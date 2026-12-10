"""Deployment hardening: real client IPs, admin login lockout, private API docs."""

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import RequestFactory

from apps.core.net import client_ip

ADMIN_LOGIN = "/admin/login/"


@pytest.fixture(autouse=True)
def _clean_cache(settings):
    # Admin pages render static URLs; tests have no collectstatic manifest.
    settings.STORAGES = settings.STORAGES | {
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}
    }
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def staff(db):
    return get_user_model().objects.create_user(
        email="editor@example.com", password="correct-horse-9", is_staff=True
    )


# ---------------------------------------------------------------- client IP


def test_client_ip_uses_trusted_header(settings):
    settings.CLIENT_IP_HEADER = "CF-Connecting-IP"
    req = RequestFactory().get(
        "/", HTTP_CF_CONNECTING_IP="203.0.113.7", HTTP_X_FORWARDED_FOR="1.1.1.1, 172.68.0.9"
    )
    assert client_ip(req) == "203.0.113.7"


def test_client_ip_falls_back_to_last_forwarded_entry(settings):
    settings.CLIENT_IP_HEADER = ""
    req = RequestFactory().get(
        "/", HTTP_CF_CONNECTING_IP="203.0.113.7", HTTP_X_FORWARDED_FOR="9.9.9.9, 172.68.0.9"
    )
    assert client_ip(req) == "172.68.0.9"  # header ignored when not trusted


def test_forged_header_from_outside_cloudflare_is_ignored(settings):
    """Someone reaching Traefik directly cannot pick their own IP."""
    settings.CLIENT_IP_HEADER = "CF-Connecting-IP"
    req = RequestFactory().get(
        "/", HTTP_CF_CONNECTING_IP="203.0.113.7", HTTP_X_FORWARDED_FOR="198.51.100.66"
    )
    assert client_ip(req) == "198.51.100.66"


def test_gateway_listed_as_trusted_peer_passes_the_header(settings):
    """The site's gateway hides the Cloudflare edge; listing it restores the real IP."""
    settings.CLIENT_IP_HEADER = "CF-Connecting-IP"
    settings.CLIENT_IP_TRUSTED_PEERS = ["11.11.11.1"]
    req = RequestFactory().get(
        "/", HTTP_CF_CONNECTING_IP="203.0.113.7", HTTP_X_FORWARDED_FOR="11.11.11.1"
    )
    assert client_ip(req) == "203.0.113.7"


def test_unlisted_gateway_is_not_trusted(settings):
    settings.CLIENT_IP_HEADER = "CF-Connecting-IP"
    settings.CLIENT_IP_TRUSTED_PEERS = []
    req = RequestFactory().get(
        "/", HTTP_CF_CONNECTING_IP="203.0.113.7", HTTP_X_FORWARDED_FOR="11.11.11.1"
    )
    assert client_ip(req) == "11.11.11.1"


def test_garbage_header_is_ignored(settings):
    settings.CLIENT_IP_HEADER = "CF-Connecting-IP"
    req = RequestFactory().get(
        "/", HTTP_CF_CONNECTING_IP="not-an-ip", HTTP_X_FORWARDED_FOR="172.68.0.9"
    )
    assert client_ip(req) == "172.68.0.9"


def test_client_ip_falls_back_when_header_missing(settings):
    settings.CLIENT_IP_HEADER = "CF-Connecting-IP"
    req = RequestFactory().get("/", REMOTE_ADDR="10.0.0.5")
    assert client_ip(req) == "10.0.0.5"


@pytest.mark.django_db
def test_contact_limit_is_per_visitor_not_per_edge(client, settings):
    """Two visitors behind one Cloudflare edge no longer share the 5/hour contact limit."""
    settings.CLIENT_IP_HEADER = "CF-Connecting-IP"
    settings.CELERY_TASK_ALWAYS_EAGER = True
    body = {
        "name": "Sita Sharma",
        "email": "sita@example.com",
        "topic": "conference",
        "subject": "Next conference",
        "message": "When will the call for papers for the next conference open?",
    }

    def send(ip):
        return client.post(
            "/api/v1/contact/", body, content_type="application/json",
            HTTP_CF_CONNECTING_IP=ip, HTTP_X_FORWARDED_FOR="172.68.0.9",
        )  # fmt: skip

    for _ in range(5):
        assert send("203.0.113.1").status_code == 201
    assert send("203.0.113.1").status_code == 429
    assert send("203.0.113.2").status_code == 201


def test_allauth_rate_limits_use_the_same_ip(settings):
    """Login and signup limits count the visitor, not Traefik."""
    from allauth.account.adapter import get_adapter

    settings.CLIENT_IP_HEADER = "CF-Connecting-IP"
    req = RequestFactory().get(
        "/", HTTP_CF_CONNECTING_IP="203.0.113.7", HTTP_X_FORWARDED_FOR="172.68.0.9"
    )
    assert get_adapter(req).get_client_ip(req) == "203.0.113.7"


# ---------------------------------------------------------------- admin lockout


def _login(client, password, ip="198.51.100.4"):
    return client.post(
        ADMIN_LOGIN,
        {"username": "editor@example.com", "password": password, "next": "/admin/"},
        REMOTE_ADDR=ip,
    )


def test_admin_login_still_works(client, staff):
    r = _login(client, "correct-horse-9")
    assert r.status_code == 302 and r.url == "/admin/"


@pytest.mark.django_db
def test_admin_login_inputs_keep_the_theme_styling(client):
    """The lockout form must not drop Unfold's input classes (fields rendered invisible)."""
    import re

    from unfold.widgets import BASE_INPUT_CLASSES

    html = client.get(ADMIN_LOGIN).content.decode()
    for name in ("username", "password"):
        tag = re.search(rf'<input[^>]*name="{name}"[^>]*>', html).group(0)
        assert BASE_INPUT_CLASSES[0] in tag, tag


def test_admin_locks_after_repeated_failures(client, staff, settings):
    settings.ADMIN_LOGIN_MAX_FAILURES = 3
    for _ in range(3):
        assert _login(client, "wrong").status_code == 200
    r = _login(client, "correct-horse-9")
    assert r.status_code == 200  # right password refused while locked
    assert b"Too many failed sign-in attempts" in r.content


def test_admin_lock_is_per_ip_too(client, staff, settings):
    settings.ADMIN_LOGIN_MAX_FAILURES = 100
    settings.ADMIN_LOGIN_MAX_FAILURES_PER_IP = 2
    for name in ("a@example.com", "b@example.com"):
        client.post(ADMIN_LOGIN, {"username": name, "password": "x"}, REMOTE_ADDR="198.51.100.9")
    assert _login(client, "correct-horse-9", ip="198.51.100.9").status_code == 200
    assert _login(client, "correct-horse-9", ip="198.51.100.10").status_code == 302


# ---------------------------------------------------------------- API docs


@pytest.mark.django_db
@pytest.mark.parametrize("url", ["/api/schema/", "/api/docs/"])
def test_docs_hidden_from_public_in_production(client, settings, url):
    settings.DEBUG = False
    assert client.get(url).status_code in (401, 403)


@pytest.mark.parametrize("url", ["/api/schema/", "/api/docs/"])
def test_docs_open_to_staff(client, staff, settings, url):
    settings.DEBUG = False
    client.force_login(staff)
    assert client.get(url).status_code == 200


# --- Page renders from the frontend container share one address -------------------

FRONTEND = "172.18.0.7"


def _anon_request(**meta):
    from django.contrib.auth.models import AnonymousUser
    from rest_framework.request import Request

    raw = RequestFactory().get("/api/v1/journals/", **meta)
    raw.user = AnonymousUser()
    return Request(raw)


def _one_per_minute():
    from apps.core.throttling import AnonRateThrottle

    class OnePerMinute(AnonRateThrottle):
        rate = "1/min"

    return OnePerMinute()


def test_frontend_renders_are_not_throttled(settings):
    settings.THROTTLE_EXEMPT_NETWORKS = ["172.16.0.0/12"]
    throttle = _one_per_minute()
    results = [throttle.allow_request(_anon_request(REMOTE_ADDR=FRONTEND), None) for _ in range(5)]
    assert results == [True] * 5


def test_traffic_through_traefik_is_still_throttled(settings):
    """A Docker-range address with X-Forwarded-For came through Traefik: not exempt."""
    settings.THROTTLE_EXEMPT_NETWORKS = ["172.16.0.0/12"]
    throttle = _one_per_minute()
    meta = {"REMOTE_ADDR": "172.18.0.1", "HTTP_X_FORWARDED_FOR": "203.0.113.9, 11.11.11.1"}
    assert throttle.allow_request(_anon_request(**meta), None) is True
    assert throttle.allow_request(_anon_request(**meta), None) is False


def test_outside_address_without_proxy_header_is_still_throttled(settings):
    settings.THROTTLE_EXEMPT_NETWORKS = ["172.16.0.0/12"]
    throttle = _one_per_minute()
    assert throttle.allow_request(_anon_request(REMOTE_ADDR="198.51.100.20"), None) is True
    assert throttle.allow_request(_anon_request(REMOTE_ADDR="198.51.100.20"), None) is False


# --- Permission grid on the Group and User admin pages -----------------------------


@pytest.fixture
def superuser(db):
    return get_user_model().objects.create_superuser(
        email="root@example.com", password="pw-123456!"
    )


def _perm(app, codename):
    from django.contrib.auth.models import Permission

    return Permission.objects.get(content_type__app_label=app, codename=codename)


def test_group_page_shows_the_grid_not_the_two_lists(client, superuser):
    client.force_login(superuser)
    html = client.get("/admin/auth/group/add/").content.decode()
    assert "data-perm-matrix" in html
    assert "Available permissions" not in html and "Hold down" not in html
    assert "System &amp; sign-in" in html


def test_group_saves_ticked_boxes_and_keeps_them_ticked(client, superuser):
    from django.contrib.auth.models import Group

    client.force_login(superuser)
    view = _perm("venues", "view_venue")
    edit = _perm("submissions", "change_submission")
    resp = client.post(
        "/admin/auth/group/add/", {"name": "Editors", "permissions": [view.pk, edit.pk]}
    )
    assert resp.status_code == 302, resp.content.decode()[:500]
    group = Group.objects.get(name="Editors")
    assert set(group.permissions.all()) == {view, edit}

    html = client.get(f"/admin/auth/group/{group.pk}/change/").content.decode()
    import re

    ticked = {int(m) for m in re.findall(r'value="(\d+)"[^>]*\bchecked\b', html.replace("\n", " "))}
    assert ticked == {view.pk, edit.pk}


def test_unticking_everything_clears_the_group(client, superuser):
    from django.contrib.auth.models import Group

    group = Group.objects.create(name="Readers")
    group.permissions.add(_perm("venues", "view_venue"))
    client.force_login(superuser)
    resp = client.post(f"/admin/auth/group/{group.pk}/change/", {"name": "Readers"})
    assert resp.status_code == 302
    assert group.permissions.count() == 0
