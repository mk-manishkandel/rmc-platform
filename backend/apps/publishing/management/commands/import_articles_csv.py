"""Import articles that are not on NepJOL (e.g. BIC JoM Vol. 1) from CSV + PDFs.

CSV columns (UTF-8, header row):
  volume, issue, year, published_date (YYYY-MM-DD), title, authors, abstract,
  keywords, first_page, last_page, article_type, pdf_file, legacy_url

authors:  "Given Family | Affiliation; Given Family | Affiliation"  (affiliation optional)
keywords: separated by ";"
pdf_file: file name inside --pdf-dir
"""

import csv
from datetime import date, datetime, time
from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.core.models import Keyword
from apps.publishing.models import Article, ArticleAuthor
from apps.venues.models import ArticleType, Edition, Venue, Volume

REQUIRED = {"volume", "issue", "year", "title", "authors"}


def split_name(full: str) -> tuple[str, str]:
    parts = full.strip().rsplit(" ", 1)
    return (parts[0], parts[1]) if len(parts) == 2 else (parts[0], "")


class Command(BaseCommand):
    help = __doc__

    def add_arguments(self, parser):
        parser.add_argument("venue")
        parser.add_argument("csv_path")
        parser.add_argument("--pdf-dir", default=".")
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, venue, csv_path, pdf_dir, dry_run, **opts):
        try:
            v = Venue.objects.get(slug=venue)
        except Venue.DoesNotExist as exc:
            raise CommandError(f"Unknown journal '{venue}'") from exc
        with open(csv_path, newline="", encoding="utf-8-sig") as fh:
            rows = list(csv.DictReader(fh))
        missing = REQUIRED - set(rows[0].keys() if rows else [])
        if missing:
            raise CommandError(f"CSV is missing columns: {', '.join(sorted(missing))}")
        pdf_root = Path(pdf_dir)
        with transaction.atomic():
            for n, row in enumerate(rows, start=2):
                self._import_row(v, row, pdf_root, n)
            if dry_run:
                transaction.set_rollback(True)
                self.stdout.write(self.style.WARNING("Dry run: nothing saved."))

    def _import_row(self, v, row, pdf_root, line):
        vol_n, iss_n, year = int(row["volume"]), int(row["issue"]), int(row["year"])
        pub = date.fromisoformat(row["published_date"]) if row.get("published_date") else None
        volume, _ = Volume.objects.get_or_create(venue=v, number=vol_n, defaults={"year": year})
        edition, _ = Edition.objects.get_or_create(
            venue=v,
            slug=f"vol-{vol_n}-no-{iss_n}",
            defaults={
                "volume": volume,
                "number": iss_n,
                "title": f"Vol. {vol_n} No. {iss_n} ({year})",
                "status": Edition.Status.PUBLISHED,
                "published_at": timezone.make_aware(datetime.combine(pub, time.min))
                if pub
                else None,
            },
        )
        title = row["title"].strip()
        art = Article.objects.filter(venue=v, edition=edition, title__iexact=title).first()
        art = art or Article(venue=v, edition=edition, source=Article.Source.MANUAL_IMPORT)
        art.title = title
        art.abstract = (row.get("abstract") or "").strip()
        art.first_page = int(row["first_page"]) if row.get("first_page") else None
        art.last_page = int(row["last_page"]) if row.get("last_page") else None
        art.order = art.first_page or line
        art.published_at = pub
        art.legacy_url = (row.get("legacy_url") or "").strip()
        art.license = v.default_license
        if row.get("article_type"):
            art.article_type = ArticleType.objects.filter(
                venue=v, name__iexact=row["article_type"].strip()
            ).first()
        pdf_name = (row.get("pdf_file") or "").strip()
        if pdf_name:
            path = pdf_root / pdf_name
            if not path.exists():
                raise CommandError(f"Line {line}: PDF not found: {path}")
            art.save()
            with path.open("rb") as fh:
                art.pdf.save(f"{v.slug}/{edition.slug}/{art.slug}.pdf", File(fh), save=False)
        art.save()
        art.keywords.set(
            [
                k
                for k in map(Keyword.get_or_create_clean, (row.get("keywords") or "").split(";"))
                if k
            ]
        )
        art.authors.all().delete()
        for i, raw in enumerate(a for a in row["authors"].split(";") if a.strip()):
            name, _, aff = raw.partition("|")
            given, family = split_name(name)
            ArticleAuthor.objects.create(
                article=art, order=i, given_name=given, family_name=family, affiliation=aff.strip()
            )
        self.stdout.write(f"Line {line}: {art.title[:70]}")
