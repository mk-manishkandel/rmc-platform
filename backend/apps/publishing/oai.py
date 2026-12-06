"""Read-only harvester for NepJOL (OJS) OAI-PMH feeds, metadataPrefix=oai_dc.

Only public metadata is read; nothing is ever written to NepJOL.
"""

from __future__ import annotations

import html
import logging
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import date

import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from lxml import etree

from apps.core.models import Keyword
from apps.venues.models import ArticleType, Edition, Venue, Volume

from .models import Article, ArticleAuthor, HarvestRun

log = logging.getLogger(__name__)

NS = {
    "oai": "http://www.openarchives.org/OAI/2.0/",
    "oai_dc": "http://www.openarchives.org/OAI/2.0/oai_dc/",
    "dc": "http://purl.org/dc/elements/1.1/",
}
SOURCE_RE = re.compile(
    r"Vol\.\s*(?P<volume>\d+)\s*No\.\s*(?P<issue>\d+)\s*\((?P<year>\d{4})\)"
    r"(?:\s*;\s*(?P<first>\d+)\s*(?:[-–]\s*(?P<last>\d+))?)?"
)
DOI_RE = re.compile(r"^10\.\d{4,9}/\S+$")
LICENSES = {
    "creativecommons.org/licenses/by/4.0": Venue.License.CC_BY_4,
    "creativecommons.org/licenses/by-nc/4.0": Venue.License.CC_BY_NC_4,
}
TYPE_NAMES = {"article": "Research Article", "review": "Review Article"}


@dataclass
class OaiAuthor:
    given_name: str
    family_name: str


@dataclass
class OaiRecord:
    identifier: str
    datestamp: str
    deleted: bool = False
    set_spec: str = ""
    title: str = ""
    authors: list[OaiAuthor] = field(default_factory=list)
    keywords: list[str] = field(default_factory=list)
    abstract: str = ""
    published: date | None = None
    article_url: str = ""
    doi: str = ""
    pdf_url: str = ""
    volume: int | None = None
    issue: int | None = None
    year: int | None = None
    first_page: int | None = None
    last_page: int | None = None
    language: str = "en"
    license: str = ""
    rights: str = ""
    type_label: str = ""

    @property
    def section_code(self) -> str:
        return self.set_spec.split(":", 1)[1] if ":" in self.set_spec else ""


def _text(el) -> str:
    return html.unescape(" ".join((el.text or "").split()))


def parse_author(raw: str) -> OaiAuthor:
    """OJS writes creators as 'Family, Given'."""
    raw = " ".join(raw.split())
    if "," in raw:
        family, given = (p.strip() for p in raw.split(",", 1))
        return OaiAuthor(given_name=given, family_name=family)
    parts = raw.rsplit(" ", 1)
    return OaiAuthor(given_name=parts[0], family_name=parts[1] if len(parts) > 1 else "")


def parse_record(rec) -> OaiRecord:
    header = rec.find("oai:header", NS)
    out = OaiRecord(
        identifier=header.findtext("oai:identifier", default="", namespaces=NS),
        datestamp=header.findtext("oai:datestamp", default="", namespaces=NS),
        deleted=header.get("status") == "deleted",
        set_spec=header.findtext("oai:setSpec", default="", namespaces=NS),
    )
    dc = rec.find("oai:metadata/oai_dc:dc", NS)
    if out.deleted or dc is None:
        return out

    def all_(tag):
        return [_text(e) for e in dc.findall(f"dc:{tag}", NS) if (e.text or "").strip()]

    out.title = (all_("title") or [""])[0]
    out.authors = [parse_author(c) for c in all_("creator")]
    out.keywords = [k for s in all_("subject") for k in re.split(r"\s*;\s*", s) if k]
    out.abstract = (all_("description") or [""])[0]
    for d in all_("date"):
        try:
            out.published = date.fromisoformat(d[:10])
            break
        except ValueError:
            continue
    for ident in all_("identifier"):
        if DOI_RE.match(ident):
            out.doi = ident
        elif ident.startswith("http") and "/article/view/" in ident:
            out.article_url = ident
    for rel in all_("relation"):
        # Galley link: .../article/view/<article_id>/<galley_id>
        if re.search(r"/article/view/\d+/\d+/?$", rel):
            out.pdf_url = rel.replace("/article/view/", "/article/download/")
            break
    for src in all_("source"):
        m = SOURCE_RE.search(src)
        if m:
            out.volume, out.issue, out.year = int(m["volume"]), int(m["issue"]), int(m["year"])
            out.first_page = int(m["first"]) if m["first"] else None
            out.last_page = int(m["last"]) if m["last"] else None
    lang = (all_("language") or ["eng"])[0]
    out.language = {"eng": "en", "nep": "ne"}.get(lang, lang[:2])
    for r in all_("rights"):
        lic = next((v for k, v in LICENSES.items() if k in r), "")
        if lic:
            out.license = lic
        else:
            out.rights = r
    for t in all_("type"):
        if not t.startswith("info:"):
            out.type_label = t
    return out


def parse_page(xml: bytes) -> tuple[list[OaiRecord], str]:
    root = etree.fromstring(xml)
    err = root.find("oai:error", NS)
    if err is not None:
        if err.get("code") == "noRecordsMatch":
            return [], ""
        raise RuntimeError(f"OAI error {err.get('code')}: {err.text}")
    records = [parse_record(r) for r in root.iterfind(".//oai:ListRecords/oai:record", NS)]
    token = root.findtext(".//oai:resumptionToken", default="", namespaces=NS).strip()
    return records, token


def fetch_records(endpoint: str, from_date: date | None = None) -> Iterator[OaiRecord]:
    session = requests.Session()
    session.headers["User-Agent"] = settings.NEPJOL_USER_AGENT
    params: dict[str, str] = {"verb": "ListRecords", "metadataPrefix": "oai_dc"}
    if from_date:
        params["from"] = from_date.isoformat()
    while True:
        resp = session.get(endpoint, params=params, timeout=settings.NEPJOL_HTTP_TIMEOUT)
        resp.raise_for_status()
        records, token = parse_page(resp.content)
        yield from records
        if not token:
            return
        params = {"verb": "ListRecords", "resumptionToken": token}


# --- Saving ------------------------------------------------------------------


def _edition_for(venue: Venue, rec: OaiRecord) -> Edition | None:
    if rec.volume is None:
        return None
    volume, _ = Volume.objects.get_or_create(
        venue=venue, number=rec.volume, defaults={"year": rec.year or rec.published.year}
    )
    slug = f"vol-{rec.volume}-no-{rec.issue}"
    edition, created = Edition.objects.get_or_create(
        venue=venue,
        slug=slug,
        defaults={
            "volume": volume,
            "number": rec.issue,
            "kind": Edition.Kind.REGULAR,
            "title": f"Vol. {rec.volume} No. {rec.issue} ({rec.year})",
            "status": Edition.Status.PUBLISHED,
        },
    )
    published = (
        timezone.make_aware(timezone.datetime.combine(rec.published, timezone.datetime.min.time()))
        if rec.published
        else None
    )
    if published and (edition.published_at is None or published < edition.published_at):
        edition.published_at = published
        edition.save(update_fields=["published_at", "updated_at"])
    return edition


def _article_type_for(venue: Venue, rec: OaiRecord) -> ArticleType | None:
    code = rec.section_code
    if not code:
        return None
    at = ArticleType.objects.filter(venue=venue, code=code).first()
    if at:
        return at
    word = rec.type_label.split()[-1].lower() if rec.type_label else ""
    name = TYPE_NAMES.get(word, rec.type_label or code)
    at, _ = ArticleType.objects.get_or_create(venue=venue, name=name, defaults={"code": code})
    return at


@transaction.atomic
def save_record(venue: Venue, rec: OaiRecord) -> str:
    """Create or update one article. Returns 'created', 'updated', 'deleted' or 'skipped'."""
    existing = Article.objects.filter(oai_identifier=rec.identifier).first()
    if existing is None and rec.doi:
        existing = Article.objects.filter(doi=rec.doi).first()

    if rec.deleted:
        if existing and existing.is_public:
            existing.is_public = False
            existing.save(update_fields=["is_public", "updated_at"])
            return "deleted"
        return "skipped"
    if not rec.title:
        return "skipped"

    article = existing or Article(venue=venue, source=Article.Source.NEPJOL_IMPORT)
    article.oai_identifier = rec.identifier
    article.title = rec.title
    article.abstract = rec.abstract
    article.language = rec.language
    article.doi = rec.doi or article.doi
    article.nepjol_url = rec.article_url
    article.nepjol_pdf_url = rec.pdf_url
    article.first_page = rec.first_page
    article.last_page = rec.last_page
    article.published_at = rec.published
    article.license = rec.license or article.license
    article.rights = rec.rights
    article.edition = _edition_for(venue, rec)
    article.article_type = _article_type_for(venue, rec)
    article.is_public = True
    article.order = rec.first_page or 0
    article.save()

    article.keywords.set([k for k in map(Keyword.get_or_create_clean, rec.keywords) if k])
    # NepJOL's oai_dc has no affiliations: keep any we already have (e.g. from the platform).
    if article.source == Article.Source.NEPJOL_IMPORT:
        old = {a.full_name.lower(): a for a in article.authors.all()}
        article.authors.all().delete()
        for i, a in enumerate(rec.authors):
            prev = old.get(f"{a.given_name} {a.family_name}".lower())
            ArticleAuthor.objects.create(
                article=article,
                order=i,
                given_name=a.given_name,
                family_name=a.family_name,
                affiliation=prev.affiliation if prev else "",
                orcid_id=prev.orcid_id if prev else "",
            )
    return "updated" if existing else "created"


def harvest_venue(
    venue: Venue, records: Iterator[OaiRecord] | None = None, incremental: bool = True
) -> HarvestRun:
    """Harvest one journal. `records` can be injected for tests."""
    from_date = None
    if incremental and records is None:
        last = venue.harvest_runs.filter(status=HarvestRun.Status.SUCCESS).first()
        from_date = last.started_at.date() if last else None
    run = HarvestRun.objects.create(venue=venue, from_date=from_date)
    lines: list[str] = []
    try:
        if records is None:
            if not venue.oai_endpoint:
                raise RuntimeError("This journal has no OAI endpoint configured.")
            records = fetch_records(venue.oai_endpoint, from_date)
        for rec in records:
            run.records_seen += 1
            try:
                result = save_record(venue, rec)
            except Exception as exc:  # keep going; report at the end
                lines.append(f"ERROR {rec.identifier}: {exc}")
                log.exception("Failed to save %s", rec.identifier)
                continue
            if result in ("created", "updated", "deleted"):
                setattr(run, result, getattr(run, result) + 1)
        run.status = HarvestRun.Status.PARTIAL if lines else HarvestRun.Status.SUCCESS
    except Exception as exc:
        lines.append(f"FAILED: {exc}")
        run.status = HarvestRun.Status.FAILED
        log.exception("Harvest failed for %s", venue)
    run.finished_at = timezone.now()
    run.log = "\n".join(lines)
    run.save()
    return run
