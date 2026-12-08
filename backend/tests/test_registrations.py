from datetime import date, timedelta

import pytest
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.conferences.models import Conference, FeeCategory, PaymentMethod, Registration

S = Registration.Status
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 200
DOCX = b"PK\x03\x04" + b"0" * 200


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    settings.STORAGES = settings.STORAGES | {
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}
    }


@pytest.fixture
def conf(db):
    c = Conference.objects.create(
        status=Conference.Status.PUBLISHED,
        slug="bicic-2099",
        edition="9th",
        name="Test",
        short="BICIC 2099",
        start_date=date(2099, 11, 1),
        dates="1 Nov 2099",
        venue="BIC",
        theme="T",
        summary="S",
        topics="Finance\nIT",
        registration_open=True,
        abstract_words=50,
        full_paper=True,
        notify_email="rmc@example.com",
    )
    qr = PaymentMethod.objects.create(name="Fonepay QR", account_details="Account: BIC")
    presenter = FeeCategory.objects.create(
        conference=c, name="Nepali presenter", amount=2000, currency="NPR"
    )
    presenter.payment_methods.add(qr)
    attendee = FeeCategory.objects.create(
        conference=c, name="Attendee", amount=1000, presents_paper=False
    )
    attendee.payment_methods.add(qr)
    FeeCategory.objects.create(conference=c, name="Guest", amount=0, presents_paper=False)
    return c


@pytest.fixture
def user(django_user_model):
    return django_user_model.objects.create_user(
        email="p@example.com", password="x-Strong-1", given_name="Asha", family_name="Rai"
    )


@pytest.fixture
def api(client, user):
    client.force_login(user)
    return client


def fee(conf, name):
    return conf.fees.get(name=name).pk


def register(api, conf, name="Nepali presenter", **extra):
    body = {
        "category": fee(conf, name),
        "phone": "+9779812345678",
        "affiliation": "BIC",
        "country": "np",
        "mode": "in_person",
        "track": "Finance",
        "title": "A paper",
        "authorList": [
            {
                "name": "Asha Rai",
                "affiliation": "BIC",
                "email": "P@example.com",
                "phone": "+9779812345678",
                "presenter": True,
            },
            {"name": "Ram Thapa", "affiliation": "TU", "email": "ram@example.com", "phone": ""},
        ],
        "abstract": "word " * 40,
        **extra,
    }
    return api.post(
        f"/api/v1/conferences/{conf.slug}/register/", body, content_type="application/json"
    )


def test_info_is_public_and_lists_open_fees(client, conf):
    r = client.get(f"/api/v1/conferences/{conf.slug}/registration/")
    assert r.status_code == 200
    data = r.json()
    assert data["open"] and data["mine"] is None and data["topics"] == ["Finance", "IT"]
    assert [f["price"] for f in data["fees"]] == ["NPR 2,000", "NPR 1,000", "Free"]
    assert client.get(f"/api/v1/conferences/{conf.slug}/").json()["registrationOpen"] is True


def test_drafts_only_for_staff(client, conf, admin_user):
    conf.status = Conference.Status.DRAFT
    conf.save()
    assert client.get(f"/api/v1/conferences/{conf.slug}/registration/").status_code == 404
    client.force_login(admin_user)
    assert client.get(f"/api/v1/conferences/{conf.slug}/registration/").status_code == 200


def test_login_required_and_open_required(client, conf, user):
    assert register(client, conf).status_code in (401, 403)
    client.force_login(user)
    conf.registration_open = False
    conf.save()
    assert register(client, conf).status_code == 403


def test_presenter_full_flow(api, conf, admin_client, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        r = register(api, conf)
    assert r.status_code == 201, r.content
    reg = Registration.objects.get()
    assert reg.status == S.REVIEW and reg.reference == "BICIC2099-001"
    assert reg.country == "NP" and str(reg.amount) == "2000.00"
    assert {m.to[0] for m in mail.outbox} == {"p@example.com", "rmc@example.com"}
    # One registration each.
    assert register(api, conf).status_code == 400

    # Committee asks for changes; the participant edits and it goes back to review.
    reg.note = "Shorten the title."
    reg.save()
    from apps.conferences import registrations as flow

    flow.set_status(reg, S.REVISION)
    assert "Shorten the title." in mail.outbox[-1].body
    r = api.patch(
        f"/api/v1/registrations/{reg.pk}/", {"title": "Shorter"}, content_type="application/json"
    )
    assert r.status_code == 200 and r.json()["status"] == "review"

    # Accept with the admin action: payment is due.
    r = admin_client.post(
        "/admin/conferences/registration/",
        {"action": "accept_abstracts", "_selected_action": [reg.pk]},
    )
    reg.refresh_from_db()
    assert reg.status == S.PAYMENT_DUE
    data = api.get(f"/api/v1/registrations/{reg.pk}/").json()
    assert data["canPay"] and data["methods"][0]["details"] == ["Account: BIC"]
    assert not data["canEdit"]

    # Pay: receipt upload.
    method = data["methods"][0]["id"]
    receipt = SimpleUploadedFile("receipt.png", PNG, content_type="image/png")
    r = api.post(
        f"/api/v1/registrations/{reg.pk}/payment/",
        {"method": method, "transaction_id": "FP123", "file": receipt},
    )
    assert r.status_code == 200, r.content
    reg.refresh_from_db()
    assert reg.status == S.PAYMENT_REVIEW and reg.receipt_name == "receipt.png"
    assert api.get(f"/api/v1/registrations/{reg.pk}/files/receipt").status_code == 200

    # Full paper is optional and allowed now.
    paper = SimpleUploadedFile("paper.docx", DOCX)
    r = api.post(f"/api/v1/registrations/{reg.pk}/paper/", {"file": paper})
    assert r.status_code == 200 and r.json()["fullPaper"]["name"] == "paper.docx"

    # Verify the payment.
    admin_client.post(
        "/admin/conferences/registration/",
        {"action": "verify_payments", "_selected_action": [reg.pk]},
    )
    reg.refresh_from_db()
    assert reg.status == S.CONFIRMED and reg.confirmed_at
    assert "confirmed" in mail.outbox[-1].subject


def test_abstract_checks(api, conf):
    r = register(api, conf, abstract="word " * 51)
    assert r.status_code == 400 and "limit is 50" in r.json()["abstract"][0]
    r = register(api, conf, title="")
    assert r.status_code == 400 and "title" in r.json()
    conf.abstract_deadline = date.today() - timedelta(days=1)
    conf.save()
    r = register(api, conf)
    assert r.status_code == 400 and "deadline" in r.json()["detail"]


def test_attendee_pays_straight_away_and_free_is_confirmed(api, conf, client, django_user_model):
    r = register(api, conf, name="Attendee", title="", abstract="")
    assert r.status_code == 201 and r.json()["status"] == "payment_due"
    assert r.json()["title"] == ""  # no paper fields kept for attendees
    other = django_user_model.objects.create_user(email="o@example.com", password="x-Strong-1")
    client.force_login(other)
    r = register(client, conf, name="Guest")
    assert r.json()["status"] == "confirmed"


def test_bad_receipt_and_others_files(api, conf, client, django_user_model):
    reg_id = register(api, conf, name="Attendee").json()["id"]
    method = PaymentMethod.objects.get(staff_only=False).pk
    fake = SimpleUploadedFile("receipt.png", b"not an image")
    r = api.post(
        f"/api/v1/registrations/{reg_id}/payment/",
        {"method": method, "transaction_id": "X", "file": fake},
    )
    assert r.status_code == 400
    ok = SimpleUploadedFile("receipt.png", PNG)
    api.post(
        f"/api/v1/registrations/{reg_id}/payment/",
        {"method": method, "transaction_id": "X", "file": ok},
    )
    other = django_user_model.objects.create_user(email="o@example.com", password="x-Strong-1")
    client.force_login(other)
    assert client.get(f"/api/v1/registrations/{reg_id}/").status_code == 404
    assert client.get(f"/api/v1/registrations/{reg_id}/files/receipt").status_code == 404


def test_full_paper_switched_off(api, conf):
    conf.full_paper = False
    conf.save()
    reg = Registration.objects.get(pk=register(api, conf).json()["id"])
    from apps.conferences import registrations as flow

    flow.set_status(reg, S.PAYMENT_DUE)
    assert not api.get(f"/api/v1/registrations/{reg.pk}/").json()["canUploadPaper"]
    paper = SimpleUploadedFile("paper.docx", DOCX)
    assert api.post(f"/api/v1/registrations/{reg.pk}/paper/", {"file": paper}).status_code == 403


def test_admin_status_change_emails(admin_client, api, conf):
    reg = Registration.objects.get(pk=register(api, conf).json()["id"])
    assert admin_client.get("/admin/conferences/registration/").status_code == 200
    url = f"/admin/conferences/registration/{reg.pk}/change/"
    page = admin_client.get(url)
    assert page.status_code == 200 and b"Order in session" in page.content
    assert admin_client.get("/admin/conferences/paymentmethod/").status_code == 200
    assert admin_client.get(f"/admin/conferences/conference/{conf.pk}/change/").status_code == 200


def test_upcoming_flag(client, conf):
    old = Conference.objects.create(
        status=Conference.Status.PUBLISHED,
        slug="bicic-2001",
        edition="1st",
        name="Old",
        short="BICIC 2001",
        start_date=date(2001, 1, 1),
        dates="1 Jan 2001",
        venue="BIC",
        theme="T",
        summary="S",
    )
    rows = {c["slug"]: c for c in client.get("/api/v1/conferences/").json()}
    assert rows[conf.slug]["upcoming"] and rows[conf.slug]["registrationOpen"]
    assert not rows[old.slug]["upcoming"] and not rows[old.slug]["registrationOpen"]


def test_author_list_checks(api, conf):
    reg = register(api, conf).json()
    assert reg["presenter"] == "Asha Rai" and reg["authors"] == "Asha Rai and Ram Thapa"
    assert reg["authorList"][0]["email"] == "p@example.com"
    assert reg["authorList"][1] == {
        "name": "Ram Thapa",
        "affiliation": "TU",
        "email": "ram@example.com",
        "phone": "",
        "presenter": False,
        "attending": False,
    }
    url = f"/api/v1/registrations/{reg['id']}/"

    def patch(people):
        return api.patch(url, {"authorList": people}, content_type="application/json")

    one = {"name": "A", "affiliation": "X", "email": "a@example.com", "phone": "9811111111"}
    r = patch([one])  # nobody presents
    assert r.status_code == 400 and "presenter" in r.json()["authorList"][0]
    r = patch([{**one, "presenter": True}, {**one, "presenter": True}])
    assert r.status_code == 400
    r = patch([{**one, "presenter": True, "phone": ""}])
    assert r.json()["authorList"] == ["Author 1: enter the phone."]
    r = patch([{**one, "presenter": True}, {"name": "B", "affiliation": "", "email": "bad"}])
    assert r.json()["authorList"] == ["Author 2: enter the institution."]
    r = patch([{**one, "presenter": True}, {"name": "B", "affiliation": "Y", "email": "bad"}])
    assert r.json()["authorList"] == ["Author 2: the email address is not valid."]
    r = patch(
        [
            {**one},
            {
                "name": "B",
                "affiliation": "Y",
                "email": "b@x.com",
                "phone": "9822222222",
                "presenter": True,
            },
        ]
    )
    assert (
        r.status_code == 200 and r.json()["presenter"] == "B" and r.json()["authors"] == "A and B"
    )
    r = patch([])
    assert r.status_code == 400


def test_register_again_after_withdrawing(api, conf, admin_client):
    first = register(api, conf).json()
    assert register(api, conf).status_code == 400  # still active
    r = api.post(
        f"/api/v1/registrations/{first['id']}/withdraw/", {}, content_type="application/json"
    )
    assert r.json()["status"] == "withdrawn"
    info = api.get(f"/api/v1/conferences/{conf.slug}/registration/").json()
    assert info["mine"] is None
    second = register(api, conf)
    assert second.status_code == 201 and second.json()["reference"] != first["reference"]
    rows = api.get("/api/v1/registrations/").json()
    assert sorted(r["active"] for r in rows) == [False, True]
    # The admin cannot bring the old one back while the new one is active.
    old = Registration.objects.get(pk=first["id"])
    r = admin_client.post(
        f"/admin/conferences/registration/{old.pk}/change/",
        {
            "status": "review",
            "note": "",
            "internal_notes": "",
            "phone": old.phone,
            "country": old.country,
            "mode": old.mode,
            "affiliation": old.affiliation,
            "designation": "",
            "paper_id": "",
            "track": "",
            "title": old.title,
            "keywords": "",
            "abstract": old.abstract,
        },
    )
    old.refresh_from_db()
    assert old.status == "withdrawn" and b"registered again" in r.content


def test_phones_are_checked_and_stored_with_country_code(api, conf):
    r = register(api, conf, phone="98123")
    assert r.status_code == 400 and "phone" in r.json()
    people = [
        {
            "name": "A",
            "affiliation": "X",
            "email": "a@x.com",
            "phone": "9812345678",
            "presenter": True,
        },
        {"name": "B", "affiliation": "Y", "email": "b@x.com", "phone": "+44 20 7946 0958"},
    ]
    r = register(api, conf, phone="+977 981-2345678", authorList=people)
    assert r.status_code == 201, r.content
    data = r.json()
    assert data["phone"] == "+9779812345678"
    assert [a["phone"] for a in data["authorList"]] == ["+9779812345678", "+442079460958"]
    url = f"/api/v1/registrations/{data['id']}/"
    bad = [{**people[0], "phone": "12"}]
    r = api.patch(url, {"authorList": bad}, content_type="application/json")
    assert r.status_code == 400 and r.json()["authorList"][0].startswith("Author 1: ")


def test_calendar_once_confirmed(api, conf, client, django_user_model):
    conf.end_date = date(2099, 11, 2)
    conf.save()
    reg = Registration.objects.get(pk=register(api, conf).json()["id"])
    url = f"/api/v1/registrations/{reg.pk}/calendar.ics"
    assert api.get(f"/api/v1/registrations/{reg.pk}/").json()["calendar"] is None
    assert api.get(url).status_code == 404
    from apps.conferences import registrations as flow

    flow.set_status(reg, S.CONFIRMED)
    assert "calendar.google.com" in mail.outbox[-1].body
    data = api.get(f"/api/v1/registrations/{reg.pk}/").json()
    assert "dates=20991101%2F20991103" in data["calendar"]["google"]
    assert "outlook.live.com" in data["calendar"]["outlook"]
    r = api.get(url)
    assert r.status_code == 200 and r["Content-Type"].startswith("text/calendar")
    body = r.content.decode()
    assert "DTSTART;VALUE=DATE:20991101\r\n" in body and "DTEND;VALUE=DATE:20991103\r\n" in body
    assert "SUMMARY:BICIC 2099" in body and all(len(x.encode()) <= 75 for x in body.split("\r\n"))
    other = django_user_model.objects.create_user(email="o@example.com", password="x-Strong-1")
    client.force_login(other)
    assert client.get(url).status_code == 404


def test_upcoming_until_the_last_day(client, conf):
    from django.utils import timezone

    today = timezone.localdate()
    conf.start_date, conf.end_date = today - timedelta(days=1), today
    conf.save()
    rows = {c["slug"]: c for c in client.get("/api/v1/conferences/").json()}
    assert rows[conf.slug]["upcoming"]


def test_fee_is_for_each_attending_author(
    api, conf, admin_client, django_capture_on_commit_callbacks
):
    people = [
        {"name": "Asha Rai", "affiliation": "BIC", "email": "p@example.com",
         "phone": "+9779812345678", "presenter": True, "attending": False},
        {"name": "Ram Thapa", "affiliation": "TU", "email": "ram@example.com", "attending": True},
        {"name": "Gita Rai", "affiliation": "KU", "email": "gita@example.com"},
    ]  # fmt: skip
    reg = register(api, conf, authorList=people).json()
    # The presenter always attends; Ram attends; Gita is in the proceedings only.
    assert [a["attending"] for a in reg["authorList"]] == [True, True, False]
    assert reg["attendees"] == 2 and reg["amount"] == "4000.00"
    assert reg["priceDetail"] == "NPR 4,000 (2 people × NPR 2,000)"
    assert reg["canChangeAttendance"]

    url = f"/api/v1/registrations/{reg['id']}/attendance/"
    r = api.post(url, {"attending": [False, False, True]}, content_type="application/json")
    assert r.json()["attendees"] == 2 and r.json()["amount"] == "4000.00"
    assert [a["attending"] for a in r.json()["authorList"]] == [True, False, True]
    r = api.post(url, {"attending": [True]}, content_type="application/json")
    assert r.status_code == 400

    obj = Registration.objects.get()
    with django_capture_on_commit_callbacks(execute=True):
        from apps.conferences import registrations as flow

        flow.set_status(obj, S.PAYMENT_DUE)
    assert "NPR 4,000 (2 people × NPR 2,000)" in mail.outbox[-1].body
    r = api.post(url, {"attending": [True, True, True]}, content_type="application/json")
    assert r.json()["amount"] == "6000.00"

    # Once the receipt is sent, it is fixed.
    Registration.objects.update(status=S.PAYMENT_REVIEW)
    r = api.post(url, {"attending": [True, False, False]}, content_type="application/json")
    assert r.status_code == 403
    r = admin_client.get(f"/admin/conferences/registration/{obj.pk}/change/")
    assert "3 attending" in r.content.decode()


def test_papers_go_into_sessions(api, conf, admin_client, django_capture_on_commit_callbacks):
    from apps.conferences import registrations as flow
    from apps.conferences.models import Session

    ia = Session.objects.create(
        conference=conf, number="I-A", title="Finance", when="Day 1", room="Hall 2",
        papers="IA-01 | Typed Person | Typed Person | Nepal | An invited paper",
    )  # fmt: skip
    ib = Session.objects.create(conference=conf, number="I-B", title="IT", when="Day 1")
    register(api, conf)
    reg = Registration.objects.get()
    url = "/admin/conferences/registration/"

    # Not accepted yet: cannot be placed.
    r = admin_client.post(url, {"action": "put_in_session", "_selected_action": [reg.pk]})
    assert r.status_code == 302 and Registration.objects.get().session is None

    flow.set_status(reg, S.PAYMENT_DUE, email=False)
    r = admin_client.post(url, {"action": "put_in_session", "_selected_action": [reg.pk]})
    assert r.status_code == 200 and b"Put 1 paper in a session" in r.content
    r = admin_client.post(
        url,
        {"action": "put_in_session", "_selected_action": [reg.pk], "apply": "yes",
         "session": ia.pk},
    )  # fmt: skip
    reg.refresh_from_db()
    assert reg.session == ia and reg.paper_id == "IA-02"  # IA-01 is a typed row

    # Not confirmed: not in the public programme yet.
    papers = client_get_sessions(admin_client, conf)
    assert [p[2] for p in papers["I-A"]] == ["IA-01"]
    with django_capture_on_commit_callbacks(execute=True):
        flow.set_status(reg, S.CONFIRMED)
    assert "Paper IA-02: Session I-A: Finance · Day 1 · Hall 2" in mail.outbox[-1].body
    papers = client_get_sessions(admin_client, conf)
    assert [p[2] for p in papers["I-A"]] == ["IA-02", "IA-01"]
    assert papers["I-A"][0][3] == "Asha Rai"

    # Moving a confirmed paper re-numbers it and tells the participant.
    with django_capture_on_commit_callbacks(execute=True):
        flow.place(reg, ib)
    reg.refresh_from_db()
    assert reg.paper_id == "IB-01" and "placed in the programme" in mail.outbox[-1].body
    me = api.get(f"/api/v1/registrations/{reg.pk}/").json()
    assert me["session"]["number"] == "I-B"
    assert conf.people.get(registration=reg).paper_id == "IB-01"

    # The session page: reorder, take out.
    r = admin_client.get(f"/admin/conferences/session/{ib.pk}/change/")
    assert r.status_code == 200 and reg.reference.encode() in r.content
    r = admin_client.get(f"/admin/conferences/conference/{conf.pk}/change/")
    assert b"Arrange papers" in r.content

    # Withdrawing takes it out of the programme.
    flow.set_status(reg, S.WITHDRAWN, email=False)
    reg.refresh_from_db()
    assert reg.session is None


def client_get_sessions(client, conf):
    data = client.get(f"/api/v1/conferences/{conf.slug}/").json()
    return {s["number"]: s["papers"] for s in data["sessions"]}


def form_data(response):
    """The POST data the admin change form would send as it stands."""
    data = {}
    adminform = response.context["adminform"]
    for name in adminform.form.fields:
        value = adminform.form[name].value()
        if value is not None and name != "add":
            data[name] = value
    for inline in response.context["inline_admin_formsets"]:
        fs = inline.formset
        for k, v in fs.management_form.initial.items():
            data[f"{fs.prefix}-{k}"] = v
        for f in fs.forms:
            for name in f.fields:
                v = f[name].value()
                if v is not None and v is not False:
                    data[f"{f.prefix}-{name}"] = v
    return data


def test_session_page_adds_orders_and_takes_out(api, conf, admin_client, django_user_model):
    from apps.conferences import registrations as flow
    from apps.conferences.models import Session

    ia = Session.objects.create(conference=conf, number="I-A", title="Finance", when="Day 1")
    register(api, conf)
    other = django_user_model.objects.create_user(email="o@example.com", password="x-Strong-1")
    api.force_login(other)
    register(api, conf, title="Second paper")
    a, b = Registration.objects.order_by("pk")
    for reg in (a, b):
        flow.set_status(reg, S.CONFIRMED, email=False)
    url = f"/admin/conferences/session/{ia.pk}/change/"
    r = admin_client.get(url)
    data = form_data(r) | {"add": [a.pk, b.pk]}
    r = admin_client.post(url, data)
    assert r.status_code == 302, r.content[:2000]
    a.refresh_from_db(), b.refresh_from_db()
    assert (a.session, a.paper_id, b.paper_id) == (ia, "IA-01", "IA-02")

    data = form_data(admin_client.get(url))
    rows = {data[k]: k.rsplit("-", 1)[0] for k in data if k.endswith("-id")}
    data[f"{rows[a.pk]}-session_order"] = 5  # a goes after b
    data[f"{rows[b.pk]}-remove"] = "on"
    assert admin_client.post(url, data).status_code == 302
    a.refresh_from_db(), b.refresh_from_db()
    assert a.session_order == 5 and b.session is None


def test_pay_on_desk_is_for_the_committee_only(
    api, conf, admin_client, django_capture_on_commit_callbacks
):
    from apps.conferences import registrations as flow

    desk = flow.desk_method()
    assert desk.staff_only
    conf.fees.get(name="Nepali presenter").payment_methods.add(desk)
    register(api, conf)
    reg = Registration.objects.get()
    flow.set_status(reg, S.PAYMENT_DUE, email=False)

    # Participants never see it, and cannot use it.
    data = api.get(f"/api/v1/registrations/{reg.pk}/").json()
    assert [m["name"] for m in data["methods"]] == ["Fonepay QR"]
    r = api.post(
        f"/api/v1/registrations/{reg.pk}/payment/",
        {"method": desk.pk, "transactionId": "X", "file": SimpleUploadedFile("r.png", PNG)},
    )
    assert r.status_code == 400

    # The committee records it from the registration page.
    with django_capture_on_commit_callbacks(execute=True):
        r = admin_client.get(f"/admin/conferences/registration/{reg.pk}/paid-at-desk/")
    assert r.status_code == 302
    reg.refresh_from_db()
    assert reg.status == S.CONFIRMED and reg.payment_method == desk and reg.paid_at
    assert "Paid at the desk (NPR 2,000)" in reg.internal_notes
    assert "Registration confirmed" in mail.outbox[-1].subject
    # Already confirmed: nothing more happens.
    assert not flow.paid_at_desk(reg, None)
