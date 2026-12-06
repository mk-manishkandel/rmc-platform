import pytest
from django.urls import reverse

pytestmark = pytest.mark.django_db


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_journal_list_and_detail(client, harvested):
    r = client.get("/api/v1/journals/")
    assert r.status_code == 200
    j = r.json()[0]
    assert j["slug"] == "bic-jom"
    assert j["article_count"] == 3
    assert j["latest_edition"]["slug"] == "vol-3-no-1"
    d = client.get("/api/v1/journals/bic-jom/").json()
    assert d["issn_online"] == "2976-1174"
    assert d["nepjol_url"] == "https://www.nepjol.info/index.php/bicjom"


def test_editions_archive(client, harvested):
    eds = client.get("/api/v1/journals/bic-jom/editions/").json()
    assert [e["slug"] for e in eds] == ["vol-3-no-1", "vol-2-no-1"]
    assert eds[1]["article_count"] == 2


def test_edition_articles_in_page_order(client, harvested):
    arts = client.get("/api/v1/journals/bic-jom/articles/?edition=vol-2-no-1").json()
    assert [a["pages"] for a in arts] == ["1–17", "18–31"]


def test_article_detail_and_search(client, harvested):
    res = client.get("/api/v1/journals/bic-jom/articles/?q=insurance").json()
    assert res["count"] == 1
    slug = res["results"][0]["slug"]
    a = client.get(f"/api/v1/journals/bic-jom/articles/{slug}/").json()
    assert a["doi_url"] == "https://doi.org/10.3126/bicjom.v2i1.84324"
    assert a["pdf_url"].startswith("https://www.nepjol.info/")
    assert a["keywords"] == ["awareness", "life insurace"]
    pdf = client.get(reverse("article-pdf", args=["bic-jom", slug]))
    assert pdf.status_code == 302


def test_me_requires_login(client):
    assert client.get("/api/v1/me/").status_code == 403


def test_me_returns_profile(client, journal, django_user_model):
    user = django_user_model.objects.create_user(
        "a@example.com", "x-very-secret", given_name="Asha"
    )
    client.force_login(user)
    r = client.get("/api/v1/me/")
    assert r.status_code == 200
    assert r.json()["full_name"] == "Asha"
    r = client.patch("/api/v1/me/", {"affiliation": "BIC"}, content_type="application/json")
    assert r.json()["affiliation"] == "BIC"


def test_signup_via_headless_api(client, journal):
    r = client.post(
        "/api/auth/browser/v1/auth/signup",
        {
            "email": "new@example.com",
            "password": "a-Long-pass-2027",
            "given_name": "Ram",
            "family_name": "Shrestha",
            "phone": "9841234567",
            "affiliation": "Tribhuvan University",
            "country": "NP",
            "accept_terms": True,
        },
        content_type="application/json",
    )
    # 401 = account created, email verification pending
    assert r.status_code == 401, r.content
    from apps.accounts.models import User

    u = User.objects.get(email="new@example.com")
    assert (u.given_name, u.family_name) == ("Ram", "Shrestha")


def test_signup_requires_terms(client, journal):
    r = client.post(
        "/api/auth/browser/v1/auth/signup",
        {"email": "x@example.com", "password": "a-Long-pass-2027", "given_name": "Ram"},
        content_type="application/json",
    )
    assert r.status_code == 400


def test_open_calls_include_upcoming_and_skip_closed(client, journal):
    from datetime import timedelta

    from django.utils import timezone

    from apps.venues.models import Edition

    now = timezone.now()
    common = {"venue": journal, "status": Edition.Status.CFP_OPEN}
    Edition.objects.create(
        title="Open", slug="open", cfp_closes_at=now + timedelta(days=30), **common
    )
    Edition.objects.create(
        title="Upcoming",
        slug="upcoming",
        cfp_opens_at=now + timedelta(days=1),
        cfp_closes_at=now + timedelta(days=60),
        **common,
    )
    Edition.objects.create(
        title="Closed", slug="closed", cfp_closes_at=now - timedelta(days=1), **common
    )

    calls = client.get(f"/api/v1/journals/{journal.slug}/").json()["open_calls"]
    assert [(c["title"], c["is_accepting_submissions"]) for c in calls] == [
        ("Open", True),
        ("Upcoming", False),
    ]
