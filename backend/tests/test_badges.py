# ruff: noqa: F811  (pytest fixtures shared from test_registrations)
import xml.etree.ElementTree as ET
from io import BytesIO

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from pypdf import PdfReader

from apps.conferences import people
from apps.conferences.badges import badges_pdf, context, fill
from apps.conferences.models import (
    Conference,
    ConferencePerson,
    Guest,
    Registration,
    Session,
    Speaker,
)
from apps.conferences.svgfiles import validate_svg

from .test_registrations import conf, media, register, user  # noqa: F401

S = Registration.Status


@pytest.fixture
def listed(conf, user, api):
    register(api, conf)
    reg = Registration.objects.get()
    reg.status = S.CONFIRMED
    reg.save()
    Guest.objects.create(conference=conf, name="Prof. Dr. Hari Joshi", role="Chief Guest")
    Speaker.objects.create(conference=conf, name="Sita Karki", role="Professor", affiliation="KU")
    Session.objects.create(
        conference=conf, number="I-A", title="Finance", when="Day 1",
        chair="Dr. Hari Joshi", moderator="Ram Thapa and Gita Rai",
    )  # fmt: skip
    return conf


@pytest.fixture
def api(client, user):
    client.force_login(user)
    return client


def test_sync_merges_roles_and_keeps_hand_edits(listed):
    n = people.sync(listed)
    assert n["added"] == 5
    by_name = {p.name: p for p in listed.people.select_related("role")}
    hari = by_name["Prof. Dr. Hari Joshi"]
    assert hari.role.key == "chief-guest" and len(hari.sources) == 2
    assert by_name["Asha Rai"].role.key == "presenter"
    assert by_name["Sita Karki"].role.key == "keynote"
    assert by_name["Gita Rai"].role.key == "moderator"

    gita = by_name["Gita Rai"]
    gita.affiliation, gita.keep_edits = "Edited", True
    gita.save()
    listed.sessions.update(moderator="Ram Thapa")
    n = people.sync(listed)
    assert n["removed"] == 0 and listed.people.get(name="Gita Rai").affiliation == "Edited"

    Registration.objects.update(status=S.WITHDRAWN)
    assert people.sync(listed)["removed"] == 1
    assert not listed.people.filter(name="Asha Rai").exists()


def test_fill_substitutes_escapes_and_drops_outside_links(listed):
    people.sync(listed)
    p = listed.people.get(name="Asha Rai")
    p.name = "Asha <Rai> & Co"
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"'
        ' viewBox="0 0 148 210"><text x="10" y="20">{{name}}</text>'
        '<rect fill="{{role_colour}}" width="1" height="1"/>'
        '<image xlink:href="http://evil.example/x.png"/>'
        '<rect id="qr" x="10" y="10" width="30" height="30"/></svg>'
    )
    out = fill(svg, context(p), qr_text=p.code).decode()
    assert "Asha &lt;Rai&gt; &amp; Co" in out
    assert p.role.colour in out
    assert "evil.example" not in out
    assert 'id="qr"' not in out and "<path" in out


def test_badges_pdf_pairs_fronts_and_backs(listed):
    people.sync(listed)
    pdf = badges_pdf(listed, list(listed.people.select_related("role", "conference")))
    reader = PdfReader(BytesIO(pdf))
    assert len(reader.pages) == 3  # 5 people, two per page
    assert round(float(reader.pages[0].mediabox.height)) == 842


def test_print_action_and_detail_actions(listed, admin_client):
    r = admin_client.get(f"/admin/conferences/conference/{listed.pk}/update-people/")
    assert r.status_code == 302 and listed.people.count() == 5
    ids = list(listed.people.values_list("pk", flat=True))
    r = admin_client.post(
        "/admin/conferences/conferenceperson/",
        {"action": "print_badges", "_selected_action": ids},
    )
    assert r.status_code == 200 and r["Content-Type"] == "application/pdf"
    assert not listed.people.filter(badge_printed_at__isnull=True).exists()
    r = admin_client.get(f"/admin/conferences/conference/{listed.pk}/preview-badges/")
    assert r.status_code == 200 and r.content.startswith(b"%PDF")
    r = admin_client.get(f"/admin/conferences/conference/{listed.pk}/change/")
    assert r.status_code == 200 and b"badge-front.svg" in r.content
    assert admin_client.get("/admin/conferences/conferenceperson/").status_code == 200
    assert admin_client.get("/admin/conferences/badgerole/").status_code == 200


def test_manual_person_and_duplicates(listed, admin_client):
    people.sync(listed)
    role = people.roles()["volunteer"]
    data = {"conference": listed.pk, "role": role.pk, "name": "Asha Rai"}
    r = admin_client.post("/admin/conferences/conferenceperson/add/", data)
    assert r.status_code == 200 and b"already on this" in r.content
    data["name"] = "New Volunteer"
    r = admin_client.post("/admin/conferences/conferenceperson/add/", data)
    assert r.status_code == 302
    p = ConferencePerson.objects.get(name="New Volunteer")
    assert p.is_manual and p.code.endswith(f"P{p.pk:03d}")
    people.sync(listed)
    assert ConferencePerson.objects.filter(name="New Volunteer").exists()


@pytest.mark.parametrize(
    "body,ok",
    [
        (b'<svg xmlns="http://www.w3.org/2000/svg"></svg>', True),
        (b'<!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg"/>', False),
        (b"<html></html>", False),
        (b"not xml", False),
    ],
)
def test_validate_svg(body, ok):
    f = SimpleUploadedFile("t.svg", body, content_type="image/svg+xml")
    if ok:
        validate_svg(f)
    else:
        with pytest.raises(ValidationError):
            validate_svg(f)


def test_titles_go_on_their_own_line():
    from apps.conferences.models import split_title

    assert split_title("Assoc. Prof. Dr. Bharat Ram Dhungana") == (
        "Assoc. Prof. Dr.",
        "Bharat Ram Dhungana",
    )
    assert split_title("Asha Rai") == ("", "Asha Rai")
    assert split_title("Dr.") == ("", "Dr.")


def test_people_list_shows_the_latest_conference_by_default(listed, admin_client):
    from datetime import date

    people.sync(listed)
    old = Conference.objects.create(
        slug="old-2001", edition="1st", name="Old", short="OLD 2001",
        start_date=date(2001, 1, 1), dates="2001", venue="BIC",
    )  # fmt: skip
    ConferencePerson.objects.create(conference=old, role=people.roles()["guest"], name="Old Guest")
    url = "/admin/conferences/conferenceperson/"
    r = admin_client.get(url)
    assert b"Asha Rai" in r.content and b"Old Guest" not in r.content
    r = admin_client.get(url + f"?conference={old.pk}")
    assert b"Old Guest" in r.content and b"Asha Rai" not in r.content
    r = admin_client.get(url + "?conference=all")
    assert b"Old Guest" in r.content and b"Asha Rai" in r.content


def test_registration_and_session_lists_show_the_latest_conference_by_default(listed, admin_client):
    from datetime import date

    old = Conference.objects.create(
        slug="old-2001", edition="1st", name="Old", short="OLD 2001",
        start_date=date(2001, 1, 1), dates="2001", venue="BIC",
    )  # fmt: skip
    Session.objects.create(conference=listed, number="NEW-1", title="Newest session")
    Session.objects.create(conference=old, number="OLD-1", title="Oldest session")
    url = "/admin/conferences/session/"
    r = admin_client.get(url)
    assert b"Newest session" in r.content and b"Oldest session" not in r.content
    r = admin_client.get(url + "?conference=all")
    assert b"Newest session" in r.content and b"Oldest session" in r.content
    assert admin_client.get("/admin/conferences/registration/").status_code == 200


def test_presenters_and_co_authors_from_registrations_and_programme(listed):
    Session.objects.create(
        conference=listed, number="I-B", title="IT", when="Day 1",
        papers="IB-01 | Kiran Shah | Kiran Shah, Mina Lama and Asha Rai | India | Paper one",
    )  # fmt: skip
    people.sync(listed)
    by_name = {p.name: p for p in listed.people.select_related("role")}
    kiran = by_name["Kiran Shah"]
    assert kiran.role.key == "presenter" and kiran.paper_id == "IB-01"
    assert kiran.country == "India"
    assert by_name["Mina Lama"].role.key == "co-author"
    # Asha presents her own registered paper: that wins over co-authoring another.
    assert by_name["Asha Rai"].role.key == "presenter"
    assert any("Co-author" in s for s in by_name["Asha Rai"].sources)
    # Ram Thapa co-authored Asha's paper but is also a moderator: the senior role wins.
    assert by_name["Ram Thapa"].role.key == "moderator"


def test_confirming_a_registration_updates_the_people_list(
    conf, api, django_capture_on_commit_callbacks
):
    from apps.conferences import registrations as flow

    register(api, conf)
    reg = Registration.objects.get()
    with django_capture_on_commit_callbacks(execute=True):
        flow.set_status(reg, S.PAYMENT_DUE, email=False)
    assert not conf.people.exists()
    with django_capture_on_commit_callbacks(execute=True):
        flow.set_status(reg, S.CONFIRMED, email=False)
    assert conf.people.get().registration == reg
    with django_capture_on_commit_callbacks(execute=True):
        flow.set_status(reg, S.WITHDRAWN, email=False)
    assert not conf.people.exists()


def test_institution_breaks_after_each_comma():
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 105 148">'
        '<text x="50" y="70" font-size="3.4" data-max-width="85" data-max-lines="3" '
        'data-line-break=",">{{affiliation}}</text></svg>'
    )
    out = fill(svg, {"affiliation": "Dean, Faculty of Management, Pokhara University, Nepal"})
    lines = [t.text for t in ET.fromstring(out).iter("{http://www.w3.org/2000/svg}tspan")]
    assert lines == ["Dean", "Faculty of Management", "Pokhara University, Nepal"]


def test_deleting_a_registration_takes_its_people_off_the_list(
    conf, api, admin_client, django_capture_on_commit_callbacks
):
    from apps.conferences import registrations as flow

    register(api, conf)
    reg = Registration.objects.get()
    with django_capture_on_commit_callbacks(execute=True):
        flow.set_status(reg, S.CONFIRMED, email=False)
    person = conf.people.get()
    person.affiliation, person.keep_edits = "Edited by hand", True
    person.save()
    with django_capture_on_commit_callbacks(execute=True):
        r = admin_client.post(f"/admin/conferences/registration/{reg.pk}/delete/", {"post": "yes"})
    assert r.status_code == 302 and not Registration.objects.exists()
    assert not conf.people.exists()
