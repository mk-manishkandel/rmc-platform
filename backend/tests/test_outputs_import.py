"""Filling in from a DOI (Crossref) and importing from ORCID, with the outside APIs mocked."""

import pytest
from django.contrib.auth import get_user_model
from django.core import mail

from apps.outputs import lookup
from apps.outputs.models import Publication

ORCID = "0000-0002-1825-0097"
ABOUT = {"role": "faculty", "programme": "Faculty of Management"}

CROSSREF = {
    "10.3126/bicjom.v2i1.84323": {
        "kind": "journal_article",
        "title": "Women Entrepreneurship and Support Systems: A Literature Review",
        "authors": "Puspa Raj Adhikari",
        "venue": "BIC Journal of Management",
        "year": 2025,
        "volume": "2",
        "issue": "1",
        "pages": "1-17",
        "doi": "10.3126/bicjom.v2i1.84323",
        "abstract": "This review ...",
        "keywords": "",
    }
}
WORKS = {
    1: {"put_code": 1, "kind": "journal_article", "title": "Women Entrepreneurship",
        "venue": "", "year": 2025, "doi": "10.3126/bicjom.v2i1.84323", "url": "",
        "authors": "", "abstract": "", "volume": "", "issue": "", "pages": ""},
    2: {"put_code": 2, "kind": "report", "title": "A working paper on remittances",
        "venue": "BIC Working Papers", "year": 2024, "doi": "", "url": "https://example.org/wp",
        "authors": "", "abstract": "", "volume": "", "issue": "", "pages": ""},
    3: {"put_code": 3, "kind": "other", "title": "A talk with no link",
        "venue": "Somewhere", "year": 2023, "doi": "", "url": "",
        "authors": "", "abstract": "", "volume": "", "issue": "", "pages": ""},
}  # fmt: skip


@pytest.fixture(autouse=True)
def _eager(settings):
    settings.CELERY_TASK_ALWAYS_EAGER = True
    settings.CONTACT_EMAIL = "rmc@example.com"


@pytest.fixture
def author(db, client):
    user = get_user_model().objects.create_user(
        email="puspa@example.com", password="pw-123456!", given_name="Puspa", family_name="Raj"
    )
    client.force_login(user)
    return user


@pytest.fixture(autouse=True)
def fake_apis(monkeypatch):
    def crossref(doi):
        doi = lookup.clean_doi(doi).lower()
        if doi not in CROSSREF:
            raise lookup.LookupFailed("No publication was found with that DOI.")
        return dict(CROSSREF[doi])

    def works(orcid):
        orcid = lookup.clean_orcid(orcid)
        return {"orcid": orcid, "name": "Puspa Raj Adhikari",
                "works": [{k: w[k] for k in ("put_code", "kind", "title", "venue", "year",
                                             "doi", "url")} for w in WORKS.values()]}  # fmt: skip

    def details(orcid, codes):
        return {c: dict(WORKS[c]) for c in codes if c in WORKS}

    monkeypatch.setattr(lookup, "crossref", crossref)
    monkeypatch.setattr(lookup, "orcid_works", works)
    monkeypatch.setattr(lookup, "orcid_details", details)


def test_fill_in_from_doi(author, client):
    r = client.get("/api/v1/my-publications/lookup/?doi=https://doi.org/10.3126/bicjom.v2i1.84323")
    assert r.status_code == 200
    assert r.json()["venue"] == "BIC Journal of Management"
    r = client.get("/api/v1/my-publications/lookup/?doi=10.9999/none")
    assert r.status_code == 400 and "No publication" in r.json()["detail"]


def test_lookups_need_login(db, client):
    assert client.get("/api/v1/my-publications/lookup/?doi=10.1/x").status_code in (401, 403)
    assert client.get("/api/v1/my-publications/orcid/").status_code in (401, 403)


def test_orcid_list_marks_what_is_already_added(author, client):
    Publication.objects.create(
        submitted_by=author, title="A working paper on Remittances!", authors="x",
        venue="x", year=2024, url="https://example.org/wp", role="faculty",
    )  # fmt: skip
    r = client.get(f"/api/v1/my-publications/orcid/?orcid=https://orcid.org/{ORCID}")
    assert r.status_code == 200
    added = {w["put_code"]: w["added"] for w in r.json()["works"]}
    assert added == {1: False, 2: True, 3: False}
    # A typo in the iD is caught before asking ORCID.
    r = client.get("/api/v1/my-publications/orcid/?orcid=0000-0002-1825-0098")
    assert r.status_code == 400 and "typo" in r.json()["detail"]


def test_orcid_list_uses_the_linked_id(author, client):
    assert client.get("/api/v1/my-publications/orcid/").json()["works"] == []
    author.orcid_id = ORCID
    author.save()
    data = client.get("/api/v1/my-publications/orcid/").json()
    assert data["linked"] == ORCID and len(data["works"]) == 3


def test_import_adds_pending_entries_once(author, client, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        r = client.post(
            "/api/v1/my-publications/orcid/",
            {"orcid": ORCID, "put_codes": [1, 2, 3], **ABOUT},
            content_type="application/json",
        )
    assert r.status_code == 201, r.json()
    assert r.json()["created"] == 2
    assert [s["title"] for s in r.json()["skipped"]] == ["A talk with no link"]
    first = Publication.objects.get(doi="10.3126/bicjom.v2i1.84323")
    # Crossref filled in what ORCID lacks; ORCID's name stands in for missing authors.
    assert first.venue == "BIC Journal of Management" and first.pages == "1-17"
    assert first.status == Publication.Status.PENDING and first.submitted_by == author
    wp = Publication.objects.get(url="https://example.org/wp")
    assert wp.authors == "Puspa Raj Adhikari" and wp.programme == "Faculty of Management"
    # One email to the RMC for the whole import.
    assert len(mail.outbox) == 1 and "2 publication(s) imported" in mail.outbox[0].body
    # Importing again adds nothing.
    r = client.post(
        "/api/v1/my-publications/orcid/",
        {"orcid": ORCID, "put_codes": [1, 2], **ABOUT},
        content_type="application/json",
    )
    assert r.status_code == 200 and r.json()["created"] == 0
    assert Publication.objects.count() == 2


def test_import_checks_student_details_first(author, client):
    r = client.post(
        "/api/v1/my-publications/orcid/",
        {"orcid": ORCID, "put_codes": [1], "role": "student", "programme": "MBA", "semester": "8"},
        content_type="application/json",
    )
    assert r.status_code == 400
    assert {"student_id", "student_email", "semester"} <= set(r.json())
    assert not Publication.objects.exists()


def test_import_ignores_works_not_on_the_record(author, client):
    r = client.post(
        "/api/v1/my-publications/orcid/",
        {"orcid": ORCID, "put_codes": [999], **ABOUT},
        content_type="application/json",
    )
    assert r.status_code == 200 and r.json()["created"] == 0


def test_admin_fill_in_from_doi(db, client):
    url = "/admin/outputs/publication/doi-lookup/?doi=10.3126/bicjom.v2i1.84323"
    # Not for the public or ordinary users: the admin login page instead.
    assert client.get(url).status_code == 302
    admin = get_user_model().objects.create_superuser(
        email="rmc@example.com", password="pw-123456!"
    )
    client.force_login(admin)
    r = client.get(url)
    assert r.status_code == 200 and r.json()["pages"] == "1-17"
    r = client.get("/admin/outputs/publication/doi-lookup/?doi=10.9999/none")
    assert r.status_code == 400 and "No publication" in r.json()["detail"]
