"""Review of listed publications and the emails around it."""

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.submissions.tasks import send_email

from .models import Publication

S = Publication.Status


def dashboard_url(pub: Publication) -> str:
    return f"{settings.SITE_URL}/dashboard/publications/{pub.pk}"


def submitted(pub: Publication, changed: bool = False) -> None:
    """A new or edited publication waits for approval: tell the RMC."""
    what = "Edited publication to check" if changed else "New publication to approve"
    admin = f"{settings.SITE_URL}/admin/outputs/publication/{pub.pk}/change/"
    who = pub.submitted_by
    body = (
        f"{what}\n\n"
        f"Title: {pub.title}\n"
        f"Authors: {pub.authors}\n"
        f"Published in: {pub.venue} ({pub.year})\n"
        f"Link: {pub.link}\n"
        f"Added by: {who.full_name if who else '-'} <{who.email if who else '-'}>, "
        f"{pub.get_role_display()}"
        + (f", {pub.programme}" if pub.programme else "")
        + (
            f"\nStudent ID: {pub.student_id} · {pub.student_email}"
            f" · {pub.term_label} {pub.semester}"
            if pub.student_id
            else ""
        )
        + f"\n\nApprove or reject it in the admin: {admin}\n"
    )
    transaction.on_commit(
        lambda: send_email.delay(f"[Publications] {what}", body, [settings.CONTACT_EMAIL])
    )


def imported(pubs: list[Publication], orcid: str) -> None:
    """Several publications came in from ORCID at once: one email to the RMC, not one each."""
    if not pubs:
        return
    who = pubs[0].submitted_by
    first = pubs[0]
    admin = f"{settings.SITE_URL}/admin/outputs/publication/?status__exact=pending"
    lines = [
        f"{len(pubs)} publication(s) imported from ORCID to approve",
        "",
        f"Added by: {who.full_name if who else '-'} <{who.email if who else '-'}>, "
        f"{first.get_role_display()}" + (f", {first.programme}" if first.programme else ""),
    ]
    if first.student_id:
        lines.append(
            f"Student ID: {first.student_id} · {first.student_email}"
            f" · {first.term_label} {first.semester}"
        )
    lines += [f"ORCID: https://orcid.org/{orcid}", ""]
    for pub in pubs:
        lines.append(f"- {pub.title} ({pub.venue}, {pub.year})\n  {pub.link}")
    lines += ["", f"Approve or reject them in the admin: {admin}"]
    body = "\n".join(lines) + "\n"
    subject = f"[Publications] {len(pubs)} imported from ORCID to approve"
    transaction.on_commit(lambda: send_email.delay(subject, body, [settings.CONTACT_EMAIL]))


def review(pub: Publication, status: str, by, note: str | None = None) -> None:
    """Approve or reject, record who did it, and email the person who added it."""
    if note is not None:
        pub.admin_note = note
    pub.status = status
    pub.reviewed_by = by
    pub.reviewed_at = timezone.now()
    pub.save(update_fields=["status", "admin_note", "reviewed_by", "reviewed_at", "updated_at"])
    notify_author(pub)


def notify_author(pub: Publication) -> None:
    user = pub.submitted_by
    if not user or pub.status == S.PENDING:
        return
    if pub.status == S.APPROVED:
        subject = "Your publication is now listed"
        text = (
            f'"{pub.title}" has been approved and is now listed on the '
            f"student and faculty publications page:\n{settings.SITE_URL}/publications"
        )
    else:
        subject = "Your publication was not approved"
        text = f'"{pub.title}" was not approved for the publications page.'
    lines = [f"Dear {user.full_name or 'author'},", "", text]
    if pub.admin_note.strip():
        lines += ["", "Note from the Research Management Cell:", pub.admin_note.strip()]
    lines += [
        "",
        f"You can see or edit it here: {dashboard_url(pub)}",
        "",
        f"Research Management Cell, Boston International College\n{settings.SITE_URL}",
    ]
    body = "\n".join(lines)
    transaction.on_commit(lambda: send_email.delay(subject, body, [user.email]))
