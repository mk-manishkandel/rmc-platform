import pytest
from django.contrib.auth import get_user_model
from django.core import mail

from apps.outputs.models import Publication

S = Publication.Status
PAPER = {
    "kind": "journal_article",
    "title": "  Digital  payments and   small firms in Chitwan ",
    "authors": "Asha Rai, Kiran Shah",
    "venue": "Journal of Business and Social Sciences",
    "year": 2025,
    "volume": "7",
    "issue": "1",
    "pages": "1-15",
    "doi": "https://doi.org/10.3126/jbss.v7i1.12345",
    "role": "student",
    "programme": "MBA",
    "student_id": "BIC-MBA-2023-014",
    "student_email": "asha.mba23@example.com",
    "semester": "3",
}


@pytest.fixture(autouse=True)
def _eager(settings):
    settings.CELERY_TASK_ALWAYS_EAGER = True
    settings.CONTACT_EMAIL = "rmc@example.com"
    settings.STORAGES = settings.STORAGES | {
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}
    }


@pytest.fixture
def author(db, client):
    user = get_user_model().objects.create_user(
        email="asha@example.com", password="pw-123456!", given_name="Asha", family_name="Rai"
    )
    client.force_login(user)
    return user


def add(client, captured, **extra):
    with captured(execute=True):
        return client.post(
            "/api/v1/my-publications/", {**PAPER, **extra}, content_type="application/json"
        )


def test_added_publication_waits_for_approval(author, client, django_capture_on_commit_callbacks):
    r = add(client, django_capture_on_commit_callbacks)
    assert r.status_code == 201, r.json()
    pub = Publication.objects.get()
    assert pub.status == S.PENDING and pub.submitted_by == author
    assert pub.doi == "10.3126/jbss.v7i1.12345"
    assert pub.title == "Digital payments and small firms in Chitwan"
    assert mail.outbox[-1].to == ["rmc@example.com"]
    assert "New publication to approve" in mail.outbox[-1].subject
    # Not public yet.
    assert client.get("/api/v1/publications/").json()["count"] == 0


def test_needs_a_doi_or_link(author, client, django_capture_on_commit_callbacks):
    r = add(client, django_capture_on_commit_callbacks, doi="", url="")
    assert r.status_code == 400
    assert not Publication.objects.exists()


def test_admin_approval_makes_it_public_and_emails_the_author(
    author, client, admin_client, django_capture_on_commit_callbacks
):
    add(client, django_capture_on_commit_callbacks)
    pub = Publication.objects.get()
    with django_capture_on_commit_callbacks(execute=True):
        r = admin_client.post(
            "/admin/outputs/publication/",
            {"action": "approve", "_selected_action": [pub.pk]},
        )
    assert r.status_code == 302
    pub.refresh_from_db()
    assert pub.status == S.APPROVED and pub.reviewed_by and pub.reviewed_at
    assert mail.outbox[-1].to == ["asha@example.com"]
    assert "now listed" in mail.outbox[-1].subject
    data = client.get("/api/v1/publications/?role=student&year=2025").json()
    assert data["count"] == 1 and data["years"] == [2025]
    item = data["results"][0]
    assert item["link"] == "https://doi.org/10.3126/jbss.v7i1.12345"
    assert "status" not in item and "admin_note" not in item
    assert client.get("/api/v1/publications/?role=faculty").json()["count"] == 0
    assert client.get("/api/v1/publications/?q=chitwan").json()["count"] == 1


def test_editing_an_approved_publication_sends_it_back_for_approval(
    author, client, django_capture_on_commit_callbacks
):
    add(client, django_capture_on_commit_callbacks)
    pub = Publication.objects.get()
    pub.status = S.APPROVED
    pub.save()
    url = f"/api/v1/my-publications/{pub.pk}/"
    with django_capture_on_commit_callbacks(execute=True):
        r = client.patch(url, {"pages": "1-16"}, content_type="application/json")
    assert r.status_code == 200 and r.json()["status"] == S.PENDING
    assert "Edited publication" in mail.outbox[-1].subject
    # Saving without changes keeps the status.
    pub.refresh_from_db()
    pub.status = S.APPROVED
    pub.save()
    r = client.patch(url, {"pages": "1-16"}, content_type="application/json")
    assert r.json()["status"] == S.APPROVED


def test_people_only_see_and_change_their_own(author, client, django_capture_on_commit_callbacks):
    add(client, django_capture_on_commit_callbacks)
    pub = Publication.objects.get()
    other = get_user_model().objects.create_user(email="o@example.com", password="pw-123456!")
    client.force_login(other)
    assert client.get("/api/v1/my-publications/").json() == []
    assert client.get(f"/api/v1/my-publications/{pub.pk}/").status_code == 404
    assert client.delete(f"/api/v1/my-publications/{pub.pk}/").status_code == 404
    client.logout()
    assert client.post("/api/v1/my-publications/", PAPER).status_code == 403


def test_reject_with_note_from_the_change_form(
    author, client, admin_client, django_capture_on_commit_callbacks
):
    add(client, django_capture_on_commit_callbacks)
    pub = Publication.objects.get()
    page = admin_client.get(f"/admin/outputs/publication/{pub.pk}/change/")
    assert page.status_code == 200
    form = {
        **{k: v for k, v in PAPER.items()},
        "doi": pub.doi,
        "url": "",
        "status": S.REJECTED,
        "admin_note": "Please add the journal's volume and a working link.",
        "indexed_in": "",
        "abstract": "",
        "keywords": "",
    }
    with django_capture_on_commit_callbacks(execute=True):
        r = admin_client.post(f"/admin/outputs/publication/{pub.pk}/change/", form)
    assert r.status_code == 302, r.context["adminform"].form.errors
    pub.refresh_from_db()
    assert pub.status == S.REJECTED
    assert "not approved" in mail.outbox[-1].subject
    assert "working link" in mail.outbox[-1].body
    mine = client.get(f"/api/v1/my-publications/{pub.pk}/").json()
    assert mine["admin_note"].startswith("Please add")


def test_students_and_alumni_give_their_student_details(
    author, client, django_capture_on_commit_callbacks
):
    for role in ("student", "alumni"):
        r = add(
            client,
            django_capture_on_commit_callbacks,
            role=role,
            student_id="",
            student_email="",
            semester="",
            programme="",
        )
        assert r.status_code == 400
        assert set(r.json()) >= {"student_id", "student_email", "semester", "programme"}
    assert not Publication.objects.exists()
    # Faculty don't: any student details sent are dropped.
    r = add(client, django_capture_on_commit_callbacks, role="faculty", programme="")
    assert r.status_code == 201, r.json()
    pub = Publication.objects.get()
    assert pub.student_id == "" and pub.semester == ""


def test_programme_and_term_must_fit(author, client, django_capture_on_commit_callbacks):
    # MBA runs in six trimesters; the bachelor's programmes in eight semesters.
    r = add(client, django_capture_on_commit_callbacks, programme="MBA", semester="7")
    assert r.status_code == 400 and "trimester" in r.json()["semester"][0]
    r = add(client, django_capture_on_commit_callbacks, programme="BIM", semester="2")
    assert r.status_code == 400 and "programme" in r.json()
    r = add(client, django_capture_on_commit_callbacks, programme="BBA-Finance", semester="8")
    assert r.status_code == 201, r.json()
    r = add(client, django_capture_on_commit_callbacks, programme="MBA", semester="6")
    assert r.status_code == 201, r.json()
    assert "trimester 6" in mail.outbox[-1].body


def test_student_details_stay_private(author, client, django_capture_on_commit_callbacks):
    add(client, django_capture_on_commit_callbacks)
    pub = Publication.objects.get()
    assert "BIC-MBA-2023-014" in mail.outbox[-1].body
    pub.status = S.APPROVED
    pub.save()
    item = client.get("/api/v1/publications/").json()["results"][0]
    assert item["programme"] == "MBA"
    assert not {"student_id", "student_email", "semester"} & set(item)
    mine = client.get(f"/api/v1/my-publications/{pub.pk}/").json()
    assert mine["student_id"] == "BIC-MBA-2023-014"
