"""Fill in publications from Crossref (by DOI) and ORCID (a person's list of works).

Both are free public APIs. Only DOIs and ORCID iDs are sent, never anything about the user.
"""

import html
import re

import requests

from .models import Publication, clean_doi

K = Publication.Kind
HEADERS = {"User-Agent": "BIC-RMC/1.0 (https://rmc.bic.edu.np)", "Accept": "application/json"}
TIMEOUT = 12
ORCID_API = "https://pub.orcid.org/v3.0"
ORCID_RE = re.compile(r"(\d{4}-\d{4}-\d{4}-\d{3}[\dX])", re.I)


class LookupFailed(Exception):
    """Something the person can act on, e.g. an unknown DOI."""


def _get(url: str) -> dict:
    try:
        r = requests.get(url, headers=HEADERS, timeout=TIMEOUT)
    except requests.RequestException as e:
        raise LookupFailed("The lookup service did not answer. Please try again.") from e
    if r.status_code == 404:
        raise LookupFailed("not found")
    if not r.ok:
        raise LookupFailed("The lookup service did not answer. Please try again.")
    return r.json()


def _squash(s: str) -> str:
    return " ".join((s or "").split())


# ---------------------------------------------------------------- Crossref

CROSSREF_KINDS = {
    "journal-article": K.JOURNAL,
    "proceedings-article": K.CONFERENCE,
    "book-chapter": K.CHAPTER,
    "book-section": K.CHAPTER,
    "book-part": K.CHAPTER,
    "book": K.BOOK,
    "monograph": K.BOOK,
    "edited-book": K.BOOK,
    "report": K.REPORT,
    "report-component": K.REPORT,
    "posted-content": K.REPORT,
}


def _strip_jats(text: str) -> str:
    text = re.sub(r"<jats:title>.*?</jats:title>", " ", text or "", flags=re.S | re.I)
    return _squash(html.unescape(re.sub(r"<[^>]+>", " ", text)))


def _person(a: dict) -> str:
    return _squash(f"{a.get('given', '')} {a.get('family', '')}") or _squash(a.get("name", ""))


def crossref(doi: str) -> dict:
    """The publication fields Crossref knows for a DOI."""
    doi = clean_doi(doi)
    if not doi.startswith("10."):
        raise LookupFailed("That does not look like a DOI. A DOI starts with 10.")
    try:
        m = _get(f"https://api.crossref.org/works/{requests.utils.quote(doi, safe='/')}")["message"]
    except LookupFailed as e:
        if str(e) == "not found":
            raise LookupFailed("No publication was found with that DOI.") from e
        raise
    year = None
    for key in ("published-print", "published-online", "issued", "published"):
        parts = (m.get(key) or {}).get("date-parts") or [[None]]
        if parts[0] and parts[0][0]:
            year = parts[0][0]
            break
    title = _squash(html.unescape(" ".join(m.get("title") or [])))
    if subtitle := _squash(" ".join(m.get("subtitle") or [])):
        title = f"{title}: {subtitle}"
    return {
        "kind": CROSSREF_KINDS.get(m.get("type", ""), K.OTHER),
        "title": title,
        "authors": ", ".join(p for p in map(_person, m.get("author") or []) if p),
        "venue": _squash(" ".join(m.get("container-title") or [])) or _squash(m.get("publisher")),
        "year": year,
        "volume": _squash(m.get("volume", "")),
        "issue": _squash(m.get("issue", "")),
        "pages": _squash(m.get("page", "")).replace("–", "-"),
        "doi": doi.lower(),
        "abstract": _strip_jats(m.get("abstract", "")),
        "keywords": ", ".join(m.get("subject") or []),
    }


# ---------------------------------------------------------------- ORCID

ORCID_KINDS = {
    "journal-article": K.JOURNAL,
    "conference-paper": K.CONFERENCE,
    "conference-abstract": K.CONFERENCE,
    "conference-poster": K.CONFERENCE,
    "book-chapter": K.CHAPTER,
    "book": K.BOOK,
    "edited-book": K.BOOK,
    "report": K.REPORT,
    "working-paper": K.REPORT,
    "preprint": K.REPORT,
}


def clean_orcid(value: str) -> str:
    m = ORCID_RE.search((value or "").strip())
    if not m:
        raise LookupFailed("Enter an ORCID iD like 0000-0002-1825-0097.")
    oid = m.group(1).upper()
    # ISO 7064 11,2 check digit, so a typo is caught here and not as "no works".
    total = 0
    for ch in oid.replace("-", "")[:-1]:
        total = (total + int(ch)) * 2
    check = (12 - total % 11) % 11
    if oid[-1] != ("X" if check == 10 else str(check)):
        raise LookupFailed("That ORCID iD has a typo: please check it.")
    return oid


def _val(d: dict | None, *path: str) -> str:
    for p in path:
        d = (d or {}).get(p)
    return _squash(d) if isinstance(d, str) else ""


def _summary(s: dict) -> dict:
    ids = (s.get("external-ids") or {}).get("external-id") or []
    doi = next(
        (
            clean_doi(i.get("external-id-value", ""))
            for i in ids
            if i.get("external-id-type") == "doi"
        ),
        "",
    )
    year = _val(s, "publication-date", "year", "value")
    return {
        "put_code": s.get("put-code"),
        "kind": ORCID_KINDS.get(s.get("type", ""), K.OTHER),
        "title": _val(s, "title", "title", "value"),
        "venue": _val(s, "journal-title", "value"),
        "year": int(year) if year.isdigit() else None,
        "doi": doi.lower(),
        "url": _val(s, "url", "value"),
    }


def orcid_works(orcid: str) -> dict:
    """The person's name and their public works, one entry per work."""
    orcid = clean_orcid(orcid)
    try:
        data = _get(f"{ORCID_API}/{orcid}/works")
    except LookupFailed as e:
        if str(e) == "not found":
            raise LookupFailed("No ORCID record was found for that iD.") from e
        raise
    works = []
    for group in data.get("group") or []:
        summaries = group.get("work-summary") or []
        if summaries:
            # ORCID puts the version the person prefers first.
            works.append(_summary(summaries[0]))
    works.sort(key=lambda w: (-(w["year"] or 0), w["title"].lower()))
    try:
        person = _get(f"{ORCID_API}/{orcid}/person").get("name") or {}
        name = _squash(
            f"{_val(person, 'given-names', 'value')} {_val(person, 'family-name', 'value')}"
        )
    except LookupFailed:
        name = ""
    return {"orcid": orcid, "name": name, "works": works}


def orcid_details(orcid: str, put_codes: list[int]) -> dict[int, dict]:
    """Full records (with the authors) for the chosen works, 100 at a time."""
    out: dict[int, dict] = {}
    for i in range(0, len(put_codes), 100):
        codes = ",".join(str(c) for c in put_codes[i : i + 100])
        for item in _get(f"{ORCID_API}/{orcid}/works/{codes}").get("bulk") or []:
            w = item.get("work")
            if not w:
                continue
            people = ((w.get("contributors") or {}).get("contributor")) or []
            authors = ", ".join(n for n in (_val(p, "credit-name", "value") for p in people) if n)
            out[w["put-code"]] = {
                **_summary(w),
                "authors": authors,
                "abstract": _squash(w.get("short-description") or ""),
                "volume": "",
                "issue": "",
                "pages": "",
            }
    return out
