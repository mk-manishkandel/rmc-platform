import pytest
from django.core.exceptions import ValidationError

from apps.accounts.phone import normalize_phone


@pytest.mark.parametrize(
    ("typed", "stored"),
    [
        ("9812345678", "+9779812345678"),
        ("981-234-5678", "+9779812345678"),
        ("+977 981 2345678", "+9779812345678"),
        ("977 9812345678", "+9779812345678"),
        ("056-597077", "+97756597077"),
        ("+44 20 7946 0958", "+442079460958"),
        ("0044 20 7946 0958", "+442079460958"),
    ],
)
def test_phone_numbers_are_stored_in_one_form(typed, stored):
    assert normalize_phone(typed) == stored


@pytest.mark.parametrize("typed", ["", "12345", "98123abc45", "+977 98123456789012"])
def test_bad_phone_numbers_are_refused(typed):
    with pytest.raises(ValidationError):
        normalize_phone(typed)


SIGNUP = {
    "email": "new@example.com",
    "password": "a-Long-pass-2026",
    "given_name": "Sita",
    "affiliation": "BIC",
    "country": "NP",
    "accept_terms": True,
}


def test_signup_requires_a_phone_number(client, db):
    url = "/api/auth/browser/v1/auth/signup"
    r = client.post(url, SIGNUP, content_type="application/json")
    assert r.status_code == 400
    assert any(e.get("param") == "phone" for e in r.json()["errors"])

    r = client.post(url, {**SIGNUP, "phone": "9812345678"}, content_type="application/json")
    assert r.status_code == 401, r.content  # 401 = created, email verification pending
    from apps.accounts.models import User

    assert User.objects.get(email="new@example.com").phone == "+9779812345678"


def test_profile_can_be_completed_and_edited(client, django_user_model):
    # As after "Sign in with Google": a name and email, nothing else
    user = django_user_model.objects.create_user(email="g@example.com", given_name="Gita")
    client.force_login(user)
    me = client.get("/api/v1/me/").json()
    assert me["phone"] == "" and not me["profile_complete"]

    bad = client.patch("/api/v1/me/", {"phone": "123"}, content_type="application/json")
    assert bad.status_code == 400 and "phone" in bad.json()
    r = client.patch(
        "/api/v1/me/",
        {"phone": "+977 9801234567", "affiliation": "BIC", "country": "np"},
        content_type="application/json",
    )
    assert r.status_code == 200, r.content
    assert r.json()["phone"] == "+9779801234567" and r.json()["profile_complete"]
    assert r.json()["country"] == "NP"
    cleared = client.patch("/api/v1/me/", {"affiliation": ""}, content_type="application/json")
    assert cleared.status_code == 400
    assert (
        client.patch(
            "/api/v1/me/", {"email": "x@example.com"}, content_type="application/json"
        ).json()["email"]
        == "g@example.com"
    )
