from pathlib import Path

import pytest
from django.core.management import call_command

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture
def journal(db):
    from apps.venues.models import Venue

    call_command("seed_bicjom", verbosity=0)
    return Venue.objects.get(slug="bic-jom")


@pytest.fixture
def sample_records():
    from apps.publishing.oai import parse_page

    records, token = parse_page((FIXTURES / "nepjol_bicjom_sample.xml").read_bytes())
    assert token == ""
    return records


@pytest.fixture
def harvested(journal, sample_records):
    from apps.publishing.oai import harvest_venue

    return harvest_venue(journal, records=iter(sample_records))
