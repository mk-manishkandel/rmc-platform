"""Submission workflow: allowed status changes, checks before submitting, codes and emails."""

from __future__ import annotations

from dataclasses import dataclass

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from apps.core.countries import COUNTRIES
from apps.venues.models import Edition, RoleAssignment

from .models import Submission, SubmissionCounter, SubmissionEvent, SubmissionFile
from .tasks import send_email

# From the journal's author guidelines (RMC notice 313-082/083).
TITLE_MAX_WORDS = 12
ABSTRACT_WORDS = (150, 250)

S = Submission.Status

# Status changes an editor may make (from -> allowed targets). See docs/01, section 3.2.
EDITOR_TRANSITIONS: dict[str, list[str]] = {
    S.SUBMITTED: [S.SCREENING, S.UNDER_REVIEW, S.RETURNED, S.DESK_REJECTED, S.WITHDRAWN],
    S.SCREENING: [S.UNDER_REVIEW, S.RETURNED, S.DESK_REJECTED, S.WITHDRAWN],
    S.UNDER_REVIEW: [S.REVISION_REQUESTED, S.ACCEPTED, S.REJECTED, S.WITHDRAWN],
    S.REVISION_REQUESTED: [S.UNDER_REVIEW, S.WITHDRAWN],
    S.RETURNED: [S.WITHDRAWN],
    S.ACCEPTED: [S.COPYEDITING, S.WITHDRAWN],
    S.COPYEDITING: [S.PROOFING],
    S.PROOFING: [S.READY],
    S.READY: [S.SENT_TO_NEPJOL, S.PUBLISHED],
    S.SENT_TO_NEPJOL: [S.PUBLISHED],
    S.REJECTED: [S.UNDER_REVIEW],  # appeal upheld
    S.DESK_REJECTED: [S.SCREENING],  # appeal upheld
}

# Statuses from which the author can withdraw on their own.
AUTHOR_CAN_WITHDRAW = {
    S.SUBMITTED,
    S.SCREENING,
    S.UNDER_REVIEW,
    S.REVISION_REQUESTED,
    S.RETURNED,
}

# Statuses in which the author can send the editors a message (e.g. to ask for a change).
AUTHOR_CAN_MESSAGE = AUTHOR_CAN_WITHDRAW - {S.RETURNED, S.REVISION_REQUESTED} | {
    S.ACCEPTED,
    S.COPYEDITING,
    S.PROOFING,
    S.READY,
}
AUTHOR_MESSAGE_MAX = 2000

# What the author is told when the status changes (subject, first paragraph).
AUTHOR_MESSAGES: dict[str, tuple[str, str]] = {
    S.SUBMITTED: (
        "Submission received",
        "Thank you. We have received your submission. The editors will check it and keep you "
        "informed by email.",
    ),
    S.SCREENING: (
        "Editorial check started",
        "The editors have started checking your submission for scope and formatting.",
    ),
    S.RETURNED: (
        "Changes needed before review",
        "The editors have returned your submission. Please make the changes below and submit "
        "it again from your dashboard.",
    ),
    S.DESK_REJECTED: (
        "Decision on your submission",
        "After an editorial assessment, the journal is unable to send your submission for peer "
        "review.",
    ),
    S.UNDER_REVIEW: (
        "Your submission is under review",
        "Your submission has been sent for peer review.",
    ),
    S.REVISION_REQUESTED: (
        "Revision requested",
        "The editors ask you to revise your submission. Please upload the revised files and a "
        "response to the reviewers from your dashboard.",
    ),
    S.ACCEPTED: ("Your submission has been accepted", "Congratulations: your paper is accepted."),
    S.REJECTED: (
        "Decision on your submission",
        "After peer review, the journal is unable to accept your submission.",
    ),
    S.COPYEDITING: ("Copyediting started", "Your accepted paper is being copyedited."),
    S.PROOFING: ("Proof ready", "The proof of your paper is being prepared for your approval."),
    S.READY: ("Ready for publication", "Your paper is ready for publication."),
    S.SENT_TO_NEPJOL: ("Sent for publication", "Your paper has been sent to NepJOL."),
    S.PUBLISHED: ("Your paper is published", "Your paper has been published."),
    S.WITHDRAWN: ("Submission withdrawn", "The submission has been withdrawn."),
}


class WorkflowError(Exception):
    pass


@dataclass
class Problem:
    field: str
    message: str


# --- Checks -----------------------------------------------------------------


def required_file_kinds(sub: Submission) -> list[str]:
    if sub.review_mode == Edition.ReviewMode.DOUBLE_BLIND:
        return [SubmissionFile.Kind.ANONYMIZED, SubmissionFile.Kind.TITLE_PAGE]
    return [SubmissionFile.Kind.MANUSCRIPT]


def check_ready(sub: Submission) -> list[Problem]:
    """Everything that must be in place before the author can submit."""
    problems: list[Problem] = _profile_problems(sub)
    if sub.edition_id:
        if sub.edition.venue_id != sub.venue_id:
            problems.append(Problem("edition", "This call belongs to another journal."))
        elif not sub.edition.is_accepting_submissions:
            problems.append(Problem("edition", "This call for papers is not open."))
    elif not sub.venue.accepts_rolling_submissions:
        problems.append(Problem("edition", "Choose one of the open calls for papers."))
    if not sub.article_type_id:
        problems.append(Problem("article_type", "Choose the type of article."))
    elif not sub.article_type.author_can_submit or sub.article_type.venue_id != sub.venue_id:
        problems.append(Problem("article_type", "This article type cannot be submitted."))
    title_words = len(sub.title.split())
    if len(sub.title.strip()) < 10:
        problems.append(Problem("title", "Enter the full title."))
    elif title_words > TITLE_MAX_WORDS:
        problems.append(
            Problem("title", f"Shorten the title to {TITLE_MAX_WORDS} words (now {title_words}).")
        )
    words = len(sub.abstract.split())
    low, high = ABSTRACT_WORDS
    if not low <= words <= high:
        problems.append(
            Problem("abstract", f"The abstract should be {low}–{high} words (now {words}).")
        )
    n_kw = sub.keywords.count()
    if not 4 <= n_kw <= 6:
        problems.append(Problem("keywords", "Add 4 to 6 keywords."))

    authors = list(sub.authors.all())
    if not authors:
        problems.append(Problem("authors", "Add at least one author."))
    elif not any(a.is_corresponding for a in authors):
        problems.append(Problem("authors", "Mark one author as the corresponding author."))
    if any(not (a.given_name and a.email and a.affiliation) for a in authors):
        problems.append(
            Problem("authors", "Every author needs a name, an email address and an affiliation.")
        )
    if any(a.country not in COUNTRIES for a in authors):
        problems.append(Problem("authors", "Choose a country for every author."))

    have = set(sub.files.filter(round=sub.current_round).values_list("kind", flat=True))
    labels = dict(SubmissionFile.Kind.choices)
    for kind in required_file_kinds(sub):
        if kind not in have:
            problems.append(Problem("files", f"Upload the {labels[kind].lower()}."))

    if not sub.conflict_of_interest.strip():
        problems.append(
            Problem("conflict_of_interest", "Declare any conflicts of interest (or write None).")
        )
    if not sub.declared_original:
        problems.append(Problem("declared_original", "Confirm that the work is original."))
    if not sub.declared_authors_agree:
        problems.append(Problem("declared_authors_agree", "Confirm that all authors agree."))
    if not sub.license_agreed_at:
        problems.append(Problem("license", "Accept the open-access licence."))
    return problems


def _profile_problems(sub: Submission) -> list[Problem]:
    if not sub.submitter.profile_complete:
        return [Problem("profile", "Complete your profile (including your phone number) first.")]
    return []


def check_revision_ready(sub: Submission) -> list[Problem]:
    have = set(sub.files.filter(round=sub.current_round + 1).values_list("kind", flat=True))
    problems = _profile_problems(sub)
    if not have & {SubmissionFile.Kind.ANONYMIZED, SubmissionFile.Kind.MANUSCRIPT}:
        problems.append(Problem("files", "Upload the revised manuscript."))
    if SubmissionFile.Kind.RESPONSE not in have:
        problems.append(Problem("files", "Upload your response to the reviewers."))
    return problems


# --- Reference codes --------------------------------------------------------


def next_reference_code(sub: Submission) -> str:
    year = timezone.localdate().year
    counter, _ = SubmissionCounter.objects.select_for_update().get_or_create(
        venue=sub.venue, year=year
    )
    counter.last += 1
    counter.save(update_fields=["last"])
    return f"{sub.venue.code}-{year}-{counter.last:04d}"


# --- Transitions ------------------------------------------------------------


def _log(sub, actor, event, old, new, message="", visibility=SubmissionEvent.Visibility.AUTHORS):
    return SubmissionEvent.objects.create(
        submission=sub,
        actor=actor,
        event=event,
        from_status=old,
        to_status=new,
        message=message,
        visibility=visibility,
    )


@transaction.atomic
def submit(sub: Submission, actor) -> Submission:
    """Author submits a draft, or resubmits one that was returned or sent back for revision."""
    sub = Submission.objects.select_for_update().get(pk=sub.pk)
    if actor.pk != sub.submitter_id:
        raise WorkflowError("Only the submitting author can submit.")
    old = sub.status
    now = timezone.now()

    if old == S.DRAFT:
        problems = check_ready(sub)
        if problems:
            raise WorkflowError(problems)
        sub.reference_code = next_reference_code(sub)
        sub.submitted_at = now
        sub.status = S.SUBMITTED
        event = "submitted"
    elif old == S.RETURNED:
        problems = check_ready(sub)
        if problems:
            raise WorkflowError(problems)
        sub.status = S.SUBMITTED
        event = "resubmitted"
    elif old == S.REVISION_REQUESTED:
        problems = check_revision_ready(sub)
        if problems:
            raise WorkflowError(problems)
        sub.current_round += 1
        sub.revised_at = now
        sub.status = S.UNDER_REVIEW
        event = "revision_submitted"
    else:
        raise WorkflowError("This submission cannot be submitted again.")

    sub.save()
    _log(sub, actor, event, old, sub.status)
    transaction.on_commit(lambda: notify_submitted(sub, event))
    return sub


@transaction.atomic
def withdraw(sub: Submission, actor, reason: str) -> Submission:
    sub = Submission.objects.select_for_update().get(pk=sub.pk)
    if actor.pk != sub.submitter_id:
        raise WorkflowError("Only the submitting author can withdraw.")
    if sub.status not in AUTHOR_CAN_WITHDRAW:
        raise WorkflowError("Please contact the editors to withdraw this submission.")
    old = sub.status
    sub.status = S.WITHDRAWN
    sub.withdrawn_reason = reason
    sub.save()
    _log(sub, actor, "withdrawn", old, sub.status, reason)
    transaction.on_commit(lambda: notify_editors(sub, f"Withdrawn by the author: {reason}"))
    return sub


@transaction.atomic
def author_message(sub: Submission, actor, message: str) -> Submission:
    """The author asks the editors for something, e.g. to correct a file after submitting."""
    if actor.pk != sub.submitter_id:
        raise WorkflowError("Only the submitting author can message the editors.")
    if sub.status not in AUTHOR_CAN_MESSAGE:
        raise WorkflowError("You can't send the editors a message at this stage.")
    _log(sub, actor, "author_message", "", "", message)
    transaction.on_commit(lambda: notify_editors(sub, f"Message from the author:\n\n{message}"))
    return sub


@transaction.atomic
def editor_transition(sub: Submission, to: str, actor, message: str = "") -> Submission:
    sub = Submission.objects.select_for_update().get(pk=sub.pk)
    old = sub.status
    if to not in EDITOR_TRANSITIONS.get(old, []):
        raise WorkflowError(f"Cannot move from {old} to {to}.")
    now = timezone.now()
    sub.status = to
    if to == S.ACCEPTED:
        sub.accepted_at = now
    elif to in (S.REJECTED, S.DESK_REJECTED):
        sub.rejected_at = now
    sub.save()
    _log(sub, actor, "status_changed", old, to, message)
    transaction.on_commit(lambda: notify_author(sub, to, message))
    return sub


# --- Emails -----------------------------------------------------------------


def _dashboard_url(sub: Submission) -> str:
    return f"{settings.SITE_URL}/dashboard/submissions/{sub.pk}"


def _signature(sub: Submission) -> str:
    return f"\n\n{sub.venue.name}\nResearch Management Cell, Boston International College\n"


def editor_emails(sub: Submission) -> list[str]:
    roles = RoleAssignment.objects.filter(
        venue=sub.venue,
        is_active=True,
        role__in=[
            RoleAssignment.Role.EDITOR_IN_CHIEF,
            RoleAssignment.Role.MANAGING_EDITOR,
            RoleAssignment.Role.ADMIN,
        ],
    ).select_related("user")
    emails = {r.user.email for r in roles}
    if sub.edition_id:
        emails |= {
            r.user.email
            for r in RoleAssignment.objects.filter(
                edition=sub.edition, is_active=True, role=RoleAssignment.Role.GUEST_EDITOR
            ).select_related("user")
        }
    if sub.venue.contact_email:
        emails.add(sub.venue.contact_email)
    if not emails:
        emails = set(
            get_user_model()
            .objects.filter(is_superuser=True, is_active=True)
            .values_list("email", flat=True)
        )
    return sorted(emails)


def notify_author(sub: Submission, status: str, message: str = "") -> None:
    subject, intro = AUTHOR_MESSAGES.get(status, ("Update on your submission", ""))
    body = (
        f"Dear {sub.submitter.full_name or 'author'},\n\n"
        f"{intro}\n\n"
        f"Submission: {sub.reference_code}\nTitle: {sub.title}\n"
        f"Status: {Submission.Status(status).label}\n"
    )
    if message:
        body += f"\nMessage from the editors:\n{message}\n"
    body += f"\nView your submission: {_dashboard_url(sub)}{_signature(sub)}"
    send_email.delay(f"{subject}: {sub.reference_code}", body, [sub.submitter.email])


def notify_editors(sub: Submission, text: str) -> None:
    body = (
        f"{text}\n\nSubmission: {sub.reference_code}\nTitle: {sub.title}\n"
        f"Journal: {sub.venue.name}\n"
        f"Call: {sub.edition.title if sub.edition_id else 'General submission'}\n"
        f"Status: {sub.get_status_display()}\n\n"
        f"Open in admin: {settings.SITE_URL}/admin/submissions/submission/{sub.pk}/change/\n"
    )
    send_email.delay(f"[{sub.reference_code}] {text.split(':')[0]}", body, editor_emails(sub))


def notify_submitted(sub: Submission, event: str) -> None:
    notify_author(sub, S.SUBMITTED if event != "revision_submitted" else S.UNDER_REVIEW)
    label = {
        "submitted": "New submission",
        "resubmitted": "Submission returned with changes",
        "revision_submitted": "Revision received",
    }[event]
    notify_editors(sub, label)
    if event == "submitted":
        for a in sub.authors.exclude(email__iexact=sub.submitter.email):
            send_email.delay(
                f"You are listed as a co-author: {sub.reference_code}",
                f"Dear {a.full_name},\n\n{sub.submitter.full_name} has submitted the paper "
                f'"{sub.title}" to {sub.venue.name} and listed you as a co-author.\n\n'
                "If you did not agree to this, please reply to the editors as soon as possible."
                f"{_signature(sub)}",
                [a.email],
            )
