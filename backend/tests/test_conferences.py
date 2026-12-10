from datetime import date
from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.conferences.models import Conference, Photo, Session

pytestmark = pytest.mark.django_db


def make(**kw):
    defaults = dict(
        slug="bicic-2027",
        edition="3rd BIC International Conference",
        name="Test conference",
        short="BICIC 2027",
        start_date=date(2027, 11, 26),
        dates="26–27 November 2027",
        venue="Boston International College",
        theme="Theme",
        summary="First paragraph.\n\nSecond paragraph.",
        status=Conference.Status.PUBLISHED,
    )
    return Conference.objects.create(**defaults | kw)


def test_archive_imported_by_migration(client):
    slugs = [c["slug"] for c in client.get("/api/v1/conferences/").json()]
    assert slugs[:4] == ["bicic-2026", "bicic-2025", "bnrc-2022", "bnrc-2021"]
    data = client.get("/api/v1/conferences/bicic-2026/").json()
    assert sum(len(s["papers"]) for s in data["sessions"]) == 106
    assert data["materials"][0]["href"].endswith(".pdf")


def test_new_conference_appears_first_and_drafts_stay_hidden(client):
    make()
    make(slug="hidden", short="Hidden", status=Conference.Status.DRAFT)
    lst = client.get("/api/v1/conferences/").json()
    assert lst[0]["slug"] == "bicic-2027" and lst[0]["year"] == 2027
    assert "hidden" not in [c["slug"] for c in lst]
    assert client.get("/api/v1/conferences/hidden/").status_code == 404
    d = client.get("/api/v1/conferences/bicic-2027/").json()
    assert d["summary"] == ["First paragraph.", "Second paragraph."]
    assert d["hasSessions"] is False


def test_papers_and_panellists_are_typed_one_per_line(client):
    conf = make()
    Session.objects.create(
        conference=conf,
        number="I-A",
        title="AI",
        when="Day 1",
        papers="IA-01 | Sita Sharma | Sita Sharma, Ram Thapa | A study of AI\n\n"
        " | Ram Thapa |  | No ID or co-authors\n",
    )
    conf.panels.create(title="Panel", members="Dr. A | Uni X\nMr. B")
    d = client.get("/api/v1/conferences/bicic-2027/").json()
    assert d["sessions"][0]["papers"] == [
        ["Sita Sharma, Ram Thapa", "A study of AI", "IA-01", "Sita Sharma", ""],
        ["", "No ID or co-authors", "", "Ram Thapa", ""],
    ]
    assert d["panels"][0]["members"] == [
        {"name": "Dr. A", "affiliation": "Uni X"},
        {"name": "Mr. B"},
    ]


def test_uploaded_photo_is_resized_to_webp(settings, tmp_path, client):
    settings.MEDIA_ROOT = tmp_path
    buf = BytesIO()
    Image.new("RGB", (4000, 3000), "orange").save(buf, "JPEG")
    conf = make()
    photo = Photo.objects.create(
        conference=conf, image=SimpleUploadedFile("Opening Day.JPG", buf.getvalue())
    )
    assert photo.image.name.endswith(".webp")
    with Image.open(photo.image.path) as img:
        assert img.format == "WEBP" and max(img.size) == 1600
    name = client.get("/api/v1/conferences/bicic-2027/").json()["photos"][0]
    assert client.get(f"/api/media/conferences/{name}").status_code == 200


def test_admin_pages_render(admin_client, settings):
    settings.STORAGES = settings.STORAGES | {
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}
    }
    conf = Conference.objects.get(slug="bicic-2026")
    assert admin_client.get("/admin/conferences/conference/").status_code == 200
    assert admin_client.get("/admin/conferences/conference/add/").status_code == 200
    r = admin_client.get(f"/admin/conferences/conference/{conf.pk}/change/")
    assert r.status_code == 200 and b"IA-01 | Vishranti Raut" in r.content


def test_rows_added_later_go_to_the_end():
    conf = make()
    a = Session.objects.create(conference=conf, number="I-A", title="A", when="Day 1")
    b = Session.objects.create(conference=conf, number="I-B", title="B", when="Day 1")
    assert (a.order, b.order) == (0, 1)
    assert [s.number for s in conf.sessions.all()] == ["I-A", "I-B"]


def test_saving_does_not_need_old_photo_files(settings, tmp_path):
    """Photos whose files are missing on disk must not block saving other changes."""
    from apps.conferences.models import validate_image

    settings.MEDIA_ROOT = tmp_path
    conf = Conference.objects.get(slug="bnrc-2021")
    for photo in conf.photos.all():
        validate_image(photo.image)  # already stored: not re-read, so no error
    conf.photos.first().save()


def test_session_papers_use_the_table_editor(admin_client, settings):
    settings.STORAGES = settings.STORAGES | {
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}
    }
    conf = Conference.objects.get(slug="bicic-2026")
    r = admin_client.get(f"/admin/conferences/conference/{conf.pk}/change/")
    assert r.content.count(b'class="rows-widget"') >= 12 + 2
    assert b"conferences/rows.js" in r.content


def test_archive_papers_got_a_presenter(client):
    """Migration 0004: one listed name becomes the presenter; lists keep all authors."""
    s26 = client.get("/api/v1/conferences/bicic-2026/").json()["sessions"][0]["papers"][0]
    assert s26[2:4] == ["IA-01", "Vishranti Raut"]
    p25 = [
        p
        for s in client.get("/api/v1/conferences/bicic-2025/").json()["sessions"]
        for p in s["papers"]
    ]
    multi = [p for p in p25 if " and " in p[0] or "," in p[0]]
    assert multi and all(p[3] and p[0].startswith(p[3]) for p in multi)
    assert all(p[3] for p in p25)


def test_2026_papers_have_full_author_lists(client):
    papers = {
        p[2]: p
        for s in client.get("/api/v1/conferences/bicic-2026/").json()["sessions"]
        for p in s["papers"]
    }
    assert papers["IA-01"][0] == "Vishranti Raut, Gaurangi Munje and Gaurav Pandey"
    assert papers["IA-01"][3] == "Vishranti Raut"
    assert sum(1 for p in papers.values() if p[0]) == 48


def test_country_column(client):
    conf = make()
    Session.objects.create(
        conference=conf,
        number="I-A",
        title="AI",
        when="Day 1",
        papers="IA-01 | Sita Sharma |  | Nepal, India | A study of AI",
    )
    d = client.get("/api/v1/conferences/bicic-2027/").json()
    assert d["sessions"][0]["papers"] == [
        ["", "A study of AI", "IA-01", "Sita Sharma", "Nepal, India"]
    ]
    papers = {
        p[2]: p
        for s in client.get("/api/v1/conferences/bicic-2026/").json()["sessions"]
        for p in s["papers"]
    }
    assert papers["IA-01"][4] == "India"
    assert all(p[4] for p in papers.values())
    assert not [p for p in papers.values() if "," in p[4]]  # one country each (0008)


# --- View-only staff see typed papers as a table, like editors do ------------------

PAPERS_TEXT = (
    "IA-01 | Vishranti Raut | Vishranti Raut and Gaurav Pandey | India | Reimagining HR\n"
    "IA-02 | Eeshu Ajwani | | India | The Impact of AI <Dependence>\n"
)


def _staff_with(*codenames):
    from django.contrib.auth import get_user_model
    from django.contrib.auth.models import Group, Permission

    user = get_user_model().objects.create_user(
        email="viewer@example.com", password="pw-123456!", is_staff=True
    )
    group = Group.objects.create(name="Viewers")
    group.permissions.set(
        Permission.objects.filter(content_type__app_label="conferences", codename__in=codenames)
    )
    user.groups.add(group)
    return user


@pytest.fixture
def plain_static(settings):
    # Admin pages render static URLs; tests have no collectstatic manifest.
    settings.STORAGES = settings.STORAGES | {
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}
    }


def _conf_with_papers():
    conf = make()
    Session.objects.create(
        conference=conf, number="I-A", title="AI", when="Day 1", papers=PAPERS_TEXT
    )
    return conf


def test_view_only_staff_see_typed_papers_as_a_table(client, plain_static):
    conf = _conf_with_papers()
    client.force_login(_staff_with("view_conference", "view_session"))
    html = client.get(f"/admin/conferences/conference/{conf.pk}/change/").content.decode()
    assert 'class="rows-readonly"' in html
    assert ".readonly:has(&gt; .rows-readonly)" not in html  # style is not escaped
    assert ".readonly:has(> .rows-readonly){max-width:none}" in html  # uses full width
    assert "<th" in html and ">Presenter</th>" in html
    assert ">Vishranti Raut</td>" in html and ">IA-02</td>" in html
    assert "&lt;Dependence&gt;" in html  # cell text is escaped
    assert "IA-01 | Vishranti Raut" not in html  # no raw pipe-joined blob


def test_editors_still_get_the_rows_editor(admin_client, plain_static):
    conf = _conf_with_papers()
    html = admin_client.get(f"/admin/conferences/conference/{conf.pk}/change/").content.decode()
    assert "data-rows-config" in html
    assert 'class="rows-readonly"' not in html


def test_parse_rows_matches_the_editor():
    from apps.conferences.widgets import parse_rows

    assert parse_rows("a | b\n\n x |y| z | w ", 3) == [["a", "b", ""], ["x", "y", "z | w"]]
    assert parse_rows("Authors | Title", 3, optional_first=True) == [["", "Authors", "Title"]]
