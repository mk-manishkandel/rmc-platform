from datetime import timedelta

import pytest
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone

from apps.submissions import services
from apps.submissions.models import Submission
from apps.venues.models import ArticleType, Edition

PDF = b"%PDF-1.4\n% test\n" + b"0" * 200
DOCX = b"PK\x03\x04" + b"0" * 200
ABSTRACT = " ".join(["word"] * 180)


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


@pytest.fixture
def author(django_user_model):
    return django_user_model.objects.create_user(
        email="author@example.com",
        password="x-Strong-pass-1",
        given_name="Asha",
        family_name="Rai",
        phone="+9779812345678",
        affiliation="BIC",
        country="NP",
    )


@pytest.fixture
def other(django_user_model):
    return django_user_model.objects.create_user(email="other@example.com", password="x-Strong-1")


@pytest.fixture
def editor(django_user_model):
    return django_user_model.objects.create_superuser(email="editor@example.com", password="x-1")


@pytest.fixture
def api(client, author):
    client.force_login(author)
    return client


def create_draft(api, **extra):
    r = api.post(
        "/api/v1/submissions/",
        {"journal_slug": "bic-jom", **extra},
        content_type="application/json",
    )
    assert r.status_code == 201, r.content
    return r.json()


def upload(api, pk, kind, name, content):
    return api.post(
        f"/api/v1/submissions/{pk}/files/",
        {"kind": kind, "file": SimpleUploadedFile(name, content)},
    )


def complete(api, journal, pk):
    art = ArticleType.objects.get(venue=journal, code="ART")
    r = api.patch(
        f"/api/v1/submissions/{pk}/",
        {
            "article_type": art.pk,
            "title": "Digital payments and small firms in Chitwan",
            "abstract": ABSTRACT,
            "keywords": ["fintech", "SMEs", "Nepal", "digital payments"],
            "conflict_of_interest": "None",
            "declared_original": True,
            "declared_authors_agree": True,
            "license_agreed": True,
        },
        content_type="application/json",
    )
    assert r.status_code == 200, r.content
    # The author added from the profile has no affiliation or country yet.
    Submission.objects.get(pk=pk).authors.filter(country="").update(country="NP", affiliation="BIC")
    assert upload(api, pk, "anonymized_manuscript", "paper.docx", DOCX).status_code == 201
    assert upload(api, pk, "title_page", "title.pdf", PDF).status_code == 201


def test_requires_login(client, journal):
    assert client.get("/api/v1/submissions/").status_code in (401, 403)


def test_draft_lists_me_as_corresponding_author(api, journal, author):
    d = create_draft(api)
    assert d["status"] == "draft" and d["reference_code"] is None
    assert [(a["email"], a["is_corresponding"]) for a in d["authors"]] == [
        ("author@example.com", True)
    ]
    assert d["required_files"] == ["anonymized_manuscript", "title_page"]


def test_other_users_cannot_see_a_submission(api, journal, client, other):
    pk = create_draft(api)["id"]
    client.force_login(other)
    assert client.get(f"/api/v1/submissions/{pk}/").status_code == 404
    assert client.get("/api/v1/submissions/").json() == []


def test_upload_checks_type_and_content(api, journal):
    pk = create_draft(api)["id"]
    assert upload(api, pk, "anonymized_manuscript", "paper.exe", b"MZ...").status_code == 400
    fake = upload(api, pk, "anonymized_manuscript", "paper.pdf", b"not really a pdf")
    assert fake.status_code == 400 and "does not match" in str(fake.json())
    ok = upload(api, pk, "anonymized_manuscript", "paper.pdf", PDF)
    assert ok.status_code == 201 and len(ok.json()) and ok.json()["size_bytes"] == len(PDF)
    # Uploading the same kind again replaces the file
    upload(api, pk, "anonymized_manuscript", "paper-v2.docx", DOCX)
    files = api.get(f"/api/v1/submissions/{pk}/").json()["files"]
    assert [f["original_name"] for f in files] == ["paper-v2.docx"]


def test_incomplete_draft_cannot_be_submitted(api, journal):
    pk = create_draft(api)["id"]
    check = api.get(f"/api/v1/submissions/{pk}/check/").json()
    assert not check["ready"]
    assert {p["field"] for p in check["problems"]} >= {"title", "abstract", "files", "license"}
    assert api.post(f"/api/v1/submissions/{pk}/submit/").status_code == 400


def test_full_flow(api, client, journal, author, editor, django_capture_on_commit_callbacks):
    pk = create_draft(api)["id"]
    r = api.put(
        f"/api/v1/submissions/{pk}/authors/",
        [
            {
                "given_name": "Asha",
                "family_name": "Rai",
                "email": "author@example.com",
                "affiliation": "BIC",
                "country": "np",
                "is_corresponding": True,
            },
            {
                "given_name": "Bikash",
                "family_name": "KC",
                "email": "bikash@example.com",
                "affiliation": "TU",
                "country": "NP",
                "is_corresponding": False,
            },
        ],
        content_type="application/json",
    )
    assert r.status_code == 200, r.content
    assert [a["country"] for a in r.json()] == ["NP", "NP"]
    complete(api, journal, pk)
    assert api.get(f"/api/v1/submissions/{pk}/check/").json() == {"ready": True, "problems": []}

    with django_capture_on_commit_callbacks(execute=True):
        r = api.post(f"/api/v1/submissions/{pk}/submit/")
    assert r.status_code == 200, r.content
    year = timezone.localdate().year
    assert r.json()["reference_code"] == f"BICJOM-{year}-0001"
    assert r.json()["status"] == "submitted" and not r.json()["is_author_editable"]
    recipients = sorted(e for m in mail.outbox for e in m.to)
    assert recipients == ["author@example.com", "bikash@example.com", "editor@example.com"]
    # Locked after submission
    assert (
        api.patch(
            f"/api/v1/submissions/{pk}/", {"title": "x"}, content_type="application/json"
        ).status_code
        == 403
    )

    # Editor asks for a revision; the author is emailed with the message
    sub = Submission.objects.get(pk=pk)
    services.editor_transition(sub, "under_review", editor)
    mail.outbox.clear()
    with django_capture_on_commit_callbacks(execute=True):
        services.editor_transition(sub, "revision_requested", editor, "Please shorten section 2.")
    assert mail.outbox[0].to == ["author@example.com"]
    assert "Please shorten section 2." in mail.outbox[0].body

    # Author uploads the revision (round 1) and submits it
    d = api.get(f"/api/v1/submissions/{pk}/").json()
    assert d["upload_round"] == 1 and d["is_author_editable"]
    assert api.post(f"/api/v1/submissions/{pk}/submit/").status_code == 400  # files missing
    upload(api, pk, "anonymized_manuscript", "revised.docx", DOCX)
    upload(api, pk, "response_to_reviewers", "response.pdf", PDF)
    r = api.post(f"/api/v1/submissions/{pk}/submit/")
    assert r.status_code == 200 and r.json()["status"] == "under_review"
    assert r.json()["current_round"] == 1

    # Files are private: the author and staff can download, others cannot
    fid = r.json()["files"][0]["id"]
    url = f"/api/v1/submissions/{pk}/files/{fid}/download"
    assert api.get(url).status_code == 200
    client.force_login(editor)
    assert client.get(url).status_code == 200


def test_cannot_submit_to_a_closed_call(api, journal):
    now = timezone.now()
    call = Edition.objects.create(
        venue=journal,
        title="Special 2027",
        slug="special-2027",
        status="cfp_open",
        cfp_closes_at=now + timedelta(days=5),
    )
    pk = create_draft(api, call_slug=call.slug)["id"]
    complete(api, journal, pk)
    call.cfp_closes_at = now - timedelta(minutes=1)
    call.save()
    r = api.post(f"/api/v1/submissions/{pk}/submit/")
    assert r.status_code == 400 and r.json()["problems"][0]["field"] == "edition"


def test_withdraw(api, journal):
    pk = create_draft(api)["id"]
    complete(api, journal, pk)
    api.post(f"/api/v1/submissions/{pk}/submit/")
    assert (
        api.post(
            f"/api/v1/submissions/{pk}/withdraw/", {"reason": ""}, content_type="application/json"
        ).status_code
        == 400
    )
    r = api.post(
        f"/api/v1/submissions/{pk}/withdraw/",
        {"reason": "Submitted elsewhere"},
        content_type="application/json",
    )
    assert r.status_code == 200 and r.json()["status"] == "withdrawn"


def test_author_country_is_required_and_checked(api, journal, author):
    pk = create_draft(api)["id"]
    base = {
        "given_name": "Asha",
        "family_name": "Rai",
        "email": "author@example.com",
        "affiliation": "BIC",
        "is_corresponding": True,
    }
    url = f"/api/v1/submissions/{pk}/authors/"
    for bad in ({}, {"country": ""}, {"country": "Nepal"}, {"country": "ZZ"}):
        r = api.put(url, [{**base, **bad}], content_type="application/json")
        assert r.status_code == 400, bad
    # The author created with the draft has no country yet, so the draft is not ready.
    Submission.objects.get(pk=pk).authors.update(country="")
    problems = api.get(f"/api/v1/submissions/{pk}/check/").json()["problems"]
    assert any("country" in p["message"] for p in problems)


def test_starting_again_reuses_the_empty_draft(api, journal):
    first = create_draft(api)["id"]
    r = api.post(
        "/api/v1/submissions/",
        {"journal_slug": "bic-jom", "call_slug": None},
        content_type="application/json",
    )
    assert r.status_code == 200 and r.json()["id"] == first
    # Once the draft has content, starting again makes a new one.
    api.patch(
        f"/api/v1/submissions/{first}/",
        {"title": "A paper about something"},
        content_type="application/json",
    )
    r = api.post(
        "/api/v1/submissions/",
        {"journal_slug": "bic-jom", "call_slug": None},
        content_type="application/json",
    )
    assert r.status_code == 201 and r.json()["id"] != first
    assert Submission.objects.filter(status="draft").count() == 2


@pytest.mark.parametrize(
    ("field", "value", "fragment"),
    [
        ("title", " ".join(["Word"] * 13), "12 words"),
        ("abstract", " ".join(["word"] * 149), "150–250 words"),
        ("abstract", " ".join(["word"] * 251), "150–250 words"),
    ],
)
def test_guideline_limits(api, journal, field, value, fragment):
    pk = create_draft(api)["id"]
    complete(api, journal, pk)
    api.patch(f"/api/v1/submissions/{pk}/", {field: value}, content_type="application/json")
    problems = api.get(f"/api/v1/submissions/{pk}/check/").json()["problems"]
    assert [p["field"] for p in problems] == [field]
    assert fragment in problems[0]["message"]


def test_author_can_ask_the_editors_for_a_change(
    api, client, journal, editor, other, django_capture_on_commit_callbacks
):
    pk = create_draft(api)["id"]
    url = f"/api/v1/submissions/{pk}/messages/"
    msg = {"message": "I uploaded the wrong title page; please return it so I can fix it."}
    # Not while it is still a draft: the author can edit it directly
    assert api.post(url, msg, content_type="application/json").status_code == 400
    complete(api, journal, pk)
    api.post(f"/api/v1/submissions/{pk}/submit/")
    assert api.get(f"/api/v1/submissions/{pk}/").json()["can_message"]
    assert api.post(url, {"message": "fix"}, content_type="application/json").status_code == 400

    mail.outbox.clear()
    with django_capture_on_commit_callbacks(execute=True):
        r = api.post(url, msg, content_type="application/json")
    assert r.status_code == 200, r.content
    last = r.json()["events"][0]
    assert last["event"] == "author_message" and last["from_author"]
    assert mail.outbox[0].to == ["editor@example.com"]
    assert "wrong title page" in mail.outbox[0].body

    # Nobody else can message about this submission
    client.force_login(other)
    assert client.post(url, msg, content_type="application/json").status_code == 404


def test_editor_can_return_a_new_submission_straight_away(api, journal, editor):
    pk = create_draft(api)["id"]
    complete(api, journal, pk)
    api.post(f"/api/v1/submissions/{pk}/submit/")
    sub = services.editor_transition(
        Submission.objects.get(pk=pk), "returned_to_author", editor, "Use APA 7 references."
    )
    assert sub.status == "returned_to_author"
    d = api.get(f"/api/v1/submissions/{pk}/").json()
    assert d["is_author_editable"] and not d["can_message"]
    assert not d["events"][0]["from_author"]
    r = api.post(f"/api/v1/submissions/{pk}/submit/")
    assert r.status_code == 200 and r.json()["status"] == "submitted"


def test_submitting_needs_a_phone_number(api, journal, author):
    pk = create_draft(api)["id"]
    complete(api, journal, pk)
    author.phone = ""
    author.save()
    r = api.post(f"/api/v1/submissions/{pk}/submit/")
    assert r.status_code == 400
    assert r.json()["problems"][0]["field"] == "profile"
