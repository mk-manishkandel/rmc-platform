import pytest
from django.core import mail

from apps.core.models import ContactMessage

URL = "/api/v1/contact/"
GOOD = {
    "name": "Sita Sharma",
    "email": "sita@example.com",
    "phone": "",
    "topic": "conference",
    "subject": "Next conference",
    "message": "When will the call for papers for the next conference open?",
}


@pytest.fixture(autouse=True)
def _eager(settings):
    settings.CELERY_TASK_ALWAYS_EAGER = True
    settings.CONTACT_EMAIL = "rmc@example.com"
    from django.core.cache import cache

    cache.clear()


@pytest.mark.django_db
def test_message_is_saved_and_emailed(client):
    r = client.post(URL, GOOD, content_type="application/json")
    assert r.status_code == 201
    m = ContactMessage.objects.get()
    assert m.status == "new" and m.user is None and m.topic == "conference"
    assert len(mail.outbox) == 1
    sent = mail.outbox[0]
    assert sent.to == ["rmc@example.com"] and sent.reply_to == ["sita@example.com"]
    assert sent.subject == "[Contact] Next conference"
    assert "Sita Sharma <sita@example.com>" in sent.body


@pytest.mark.django_db
def test_validation(client):
    r = client.post(
        URL, {**GOOD, "message": "too short", "email": "nope"}, content_type="application/json"
    )
    assert r.status_code == 400
    assert set(r.json()) >= {"message", "email"}
    assert not ContactMessage.objects.exists()


@pytest.mark.django_db
def test_honeypot_is_silently_dropped(client):
    r = client.post(URL, {**GOOD, "website": "http://spam"}, content_type="application/json")
    assert r.status_code == 201
    assert not ContactMessage.objects.exists() and not mail.outbox


@pytest.mark.django_db
def test_rate_limited(client):
    codes = [client.post(URL, GOOD, content_type="application/json").status_code for _ in range(6)]
    assert codes[:5] == [201] * 5 and codes[5] == 429
