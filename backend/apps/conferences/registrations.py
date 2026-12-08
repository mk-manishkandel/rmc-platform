"""Registration workflow: abstract → review → payment → confirmed, with emails.

presenter:  review ⇄ revision → payment_due → payment_review → confirmed
                   ↘ rejected                ↖ (receipt not verified)
attendee:   payment_due → payment_review → confirmed
free fee:   acceptance (or registering, for attendees) confirms at once.
"""

import re

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.submissions.tasks import send_email

from .models import PaymentMethod, Registration, Session, split_row

S = Registration.Status


def after_acceptance(reg: Registration) -> str:
    return S.PAYMENT_DUE if reg.amount > 0 else S.CONFIRMED


def next_reference(reg: Registration) -> str:
    prefix = re.sub(r"[^A-Z0-9]", "", reg.conference.short.upper())[:16] or "REG"
    n = Registration.objects.filter(conference=reg.conference, reference__isnull=False).count()
    while True:
        n += 1
        ref = f"{prefix}-{n:03d}"
        if not Registration.objects.filter(reference=ref).exists():
            return ref


@transaction.atomic
def create(reg: Registration) -> Registration:
    """Save a new registration made by a participant."""
    cat = reg.category
    reg.fee_each, reg.currency = cat.amount, cat.currency
    reg.recalculate()
    reg.status = S.REVIEW if cat.presents_paper else after_acceptance(reg)
    if reg.status == S.CONFIRMED:
        reg.confirmed_at = timezone.now()
    reg.save()
    reg.reference = next_reference(reg)
    reg.save(update_fields=["reference"])
    if reg.status == S.CONFIRMED:
        refresh_people(reg)
    transaction.on_commit(lambda: notify_participant(reg, "received"))
    transaction.on_commit(
        lambda: notify_committee(reg, "New abstract" if cat.presents_paper else "New registration")
    )
    return reg


def set_status(reg: Registration, new: str, *, email: bool = True) -> None:
    """Move to a new status (admin), stamp times and tell the participant."""
    old = reg.status
    if new == old:
        return
    if new == S.PAYMENT_DUE and reg.amount <= 0:
        new = S.CONFIRMED
    reg.status = new
    if new in (S.WITHDRAWN, S.REJECTED):
        reg.session = None  # no longer in the programme
    if new == S.CONFIRMED and not reg.confirmed_at:
        reg.confirmed_at = timezone.now()
    if new != S.CONFIRMED:
        reg.confirmed_at = None
    reg.save()
    if S.CONFIRMED in (old, new):
        refresh_people(reg)  # joins (or leaves) the badge list
    if email:
        event = "payment_failed" if (old, new) == (S.PAYMENT_REVIEW, S.PAYMENT_DUE) else new
        notify_participant(reg, event)


# --- Paying at the desk ----------------------------------------------------


def desk_method() -> PaymentMethod:
    method = PaymentMethod.objects.filter(staff_only=True, is_active=True).first()
    return method or PaymentMethod.objects.create(name="Pay on desk", staff_only=True)


def paid_at_desk(reg: Registration, by, receipt: str = "") -> bool:
    """The committee took the fee in person: record it and confirm. False if not due."""
    if reg.status != S.PAYMENT_DUE:
        return False
    when = timezone.now()
    reg.payment_method = desk_method()
    reg.transaction_id = receipt or reg.transaction_id or "Paid at desk"
    reg.paid_at = when
    who = getattr(by, "full_name", "") or getattr(by, "email", "") or "the committee"
    note = f"Paid at the desk ({reg.price_detail}), recorded by {who} on {when:%Y-%m-%d %H:%M}."
    reg.internal_notes = f"{reg.internal_notes.strip()}\n{note}".strip()
    reg.save()
    set_status(reg, S.CONFIRMED)
    return True


# --- Sessions ----------------------------------------------------------------

# Papers can be placed in a session once accepted; the public programme shows them once
# confirmed.
SCHEDULABLE = (S.PAYMENT_DUE, S.PAYMENT_REVIEW, S.CONFIRMED)


def id_prefix(session: Session) -> str:
    return re.sub(r"[^A-Za-z0-9]", "", session.number).upper() or "P"


def next_paper_id(session: Session, exclude: int | None = None) -> str:
    """The next free ID in the session's style: IA-01, IA-02, ..."""
    prefix = id_prefix(session)
    conf = session.conference
    taken = set(
        Registration.objects.filter(conference=conf).exclude(paper_id="").exclude(pk=exclude)
        .values_list("paper_id", flat=True)
    )  # fmt: skip
    for s in conf.sessions.all():  # typed rows use IDs too
        taken |= {split_row(line)[0] for line in s.papers.splitlines() if line.strip()}
    n = 1
    while f"{prefix}-{n:02d}" in taken:
        n += 1
    return f"{prefix}-{n:02d}"


def place(reg: Registration, session: Session | None, *, email: bool = True) -> None:
    """Put the paper in a session (or take it out), giving it an ID if it has none."""
    if session is not None and session.conference_id != reg.conference_id:
        raise ValueError("That session belongs to another conference.")
    moved = session is not None and reg.session_id != session.pk
    before = reg.session
    reg.session = session
    if session is not None and moved:
        last = session.registered_papers.exclude(pk=reg.pk).order_by("-session_order").first()
        reg.session_order = (last.session_order + 1) if last else 1
        # A missing ID, or one made for the old session, becomes the next ID here;
        # an ID typed in another style is kept.
        made_for_old = before is not None and reg.paper_id.startswith(id_prefix(before) + "-")
        if not reg.paper_id or made_for_old:
            reg.paper_id = next_paper_id(session, exclude=reg.pk)
    reg.save()
    if reg.status == S.CONFIRMED:
        refresh_people(reg)  # badges carry the paper ID
        if moved and email:
            transaction.on_commit(lambda: notify_participant(reg, "scheduled"))


def refresh_people(reg: Registration) -> None:
    """Bring the conference's people list (badges) up to date once this change is saved."""
    from . import people

    conf = reg.conference
    transaction.on_commit(lambda: people.sync(conf))


# --- Email -----------------------------------------------------------------

MESSAGES = {
    "received": (
        "Registration received",
        "Thank you for registering for {conf}.\n\n{next}",
    ),
    S.REVISION: (
        "Changes requested to your abstract",
        "The committee has asked for changes to your abstract for {conf}. "
        "Please update it from your dashboard.",
    ),
    S.REJECTED: (
        "Your abstract",
        "Thank you for your interest in {conf}. We regret that your abstract was not "
        "accepted this time.",
    ),
    S.PAYMENT_DUE: (
        "Abstract accepted: please pay the registration fee",
        "Congratulations! Your abstract for {conf} has been accepted.\n\n"
        "Please pay the registration fee of {price_detail} and upload your receipt from your "
        "dashboard to confirm your place.",
    ),
    "payment_failed": (
        "We could not verify your payment",
        "We could not verify the payment you sent for {conf}. Please check the details "
        "and upload your receipt again from your dashboard.",
    ),
    S.CONFIRMED: (
        "Registration confirmed",
        "Your registration for {conf} is confirmed. We look forward to seeing you.",
    ),
    S.WITHDRAWN: (
        "Registration withdrawn",
        "Your registration for {conf} has been withdrawn.",
    ),
    "scheduled": (
        "Your session",
        "Your paper for {conf} has been placed in the programme.",
    ),
    S.REVIEW: (
        "Your abstract is under review",
        "Your abstract for {conf} is under review. We will email you when there is a decision.",
    ),
}


def dashboard_url(reg: Registration) -> str:
    return f"{settings.SITE_URL}/dashboard/registrations/{reg.pk}"


def _next_step(reg: Registration) -> str:
    if reg.status == S.REVIEW:
        return "The committee will review your abstract and email you the decision."
    if reg.status == S.PAYMENT_DUE:
        return (
            f"Please pay the registration fee of {reg.price_detail} and upload your receipt "
            "from your dashboard."
        )
    return "Your registration is confirmed."


def notify_participant(reg: Registration, event: str) -> None:
    if event not in MESSAGES:
        return
    subject, text = MESSAGES[event]
    body = text.format(
        conf=reg.conference.short,
        price=reg.price,
        price_detail=reg.price_detail,
        next=_next_step(reg),
    )
    name = reg.user.full_name or "participant"
    lines = [f"Dear {name},", "", body]
    if reg.note.strip() and event != "received":
        lines += ["", "Message from the committee:", reg.note.strip()]
    if reg.session and reg.status == S.CONFIRMED:
        lines += ["", f"Paper {reg.paper_id}: {reg.session_text()}"]
    if reg.status == S.CONFIRMED:
        from .calendar import links

        lines += [
            "",
            f"{reg.conference.short}: {reg.conference.dates}, {reg.conference.venue}",
            f"Add it to Google Calendar: {links(reg)['google']}",
            "(Your registration page also has Outlook and Apple calendar files.)",
        ]
    lines += [
        "",
        f"Reference: {reg.reference}",
        f"Your registration: {dashboard_url(reg)}",
        "",
        f"Research Management Cell, Boston International College\n{settings.SITE_URL}",
    ]
    send_email.delay(f"{reg.conference.short}: {subject}", "\n".join(lines), [reg.user.email])


def committee_emails(reg: Registration) -> list[str]:
    return [reg.conference.notify_email or settings.CONTACT_EMAIL]


def notify_committee(reg: Registration, what: str) -> None:
    admin = f"{settings.SITE_URL}/admin/conferences/registration/{reg.pk}/change/"
    body = (
        f"{what} for {reg.conference.short}\n\n"
        f"Reference: {reg.reference}\n"
        f"Name: {reg.user.get_full_name() or reg.user.email} <{reg.user.email}>\n"
        f"Category: {reg.category.name} ({reg.price_detail})\n"
        + (f"Title: {reg.title}\n" if reg.title else "")
        + f"\nOpen in the admin: {admin}\n"
    )
    send_email.delay(f"[{reg.reference}] {what}", body, committee_emails(reg))
