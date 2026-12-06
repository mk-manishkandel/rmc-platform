from datetime import date

import pytest

from apps.publishing.models import Article, HarvestRun
from apps.publishing.oai import harvest_venue, parse_author
from apps.venues.models import Edition, Volume


def test_parse_author_family_given():
    a = parse_author("Adhikari, Puspa Raj")
    assert (a.given_name, a.family_name) == ("Puspa Raj", "Adhikari")


def test_parse_record_fields(sample_records):
    rec = sample_records[0]
    assert rec.title.startswith("Women Entrepreneurship")
    assert rec.doi == "10.3126/bicjom.v2i1.84323"
    assert rec.article_url.endswith("/article/view/84323")
    assert rec.pdf_url == "https://www.nepjol.info/index.php/bicjom/article/download/84323/64292"
    assert (rec.volume, rec.issue, rec.year) == (2, 1, 2025)
    assert (rec.first_page, rec.last_page) == (1, 17)
    assert rec.published == date(2025, 9, 15)
    assert rec.license == "CC-BY-4.0"
    assert rec.language == "en"
    assert rec.section_code == "REV"
    assert "women's entrepreneurship" in rec.abstract  # HTML entity decoded
    assert sample_records[-1].deleted


@pytest.mark.django_db
def test_harvest_creates_volumes_editions_articles(harvested):
    assert harvested.status == HarvestRun.Status.SUCCESS
    assert (harvested.records_seen, harvested.created) == (4, 3)
    assert Volume.objects.count() == 2
    ed = Edition.objects.get(slug="vol-2-no-1")
    assert ed.title == "Vol. 2 No. 1 (2025)"
    assert ed.status == Edition.Status.PUBLISHED
    assert ed.articles.count() == 2
    art = Article.objects.get(doi="10.3126/bicjom.v3i1.100422")
    assert [a.full_name for a in art.authors.all()] == ["Deepak Ojha", "Rabindra Ghimire"]
    assert art.article_type.name == "Review Article"
    assert art.pages == "1–19"
    assert art.source == Article.Source.NEPJOL_IMPORT


@pytest.mark.django_db
def test_harvest_is_idempotent(journal, sample_records, harvested):
    run = harvest_venue(journal, records=iter(sample_records))
    assert (run.created, run.updated) == (0, 3)
    assert Article.objects.count() == 3


@pytest.mark.django_db
def test_deleted_record_hides_article(journal, sample_records, harvested):
    rec = sample_records[0]
    rec.deleted = True
    run = harvest_venue(journal, records=iter([rec]))
    assert run.deleted == 1
    assert not Article.objects.get(oai_identifier=rec.identifier).is_public
