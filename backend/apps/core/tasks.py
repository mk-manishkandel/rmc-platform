from celery import shared_task
from django.conf import settings
from django.core.mail import EmailMessage

from .models import ContactMessage


@shared_task(autoretry_for=(Exception,), retry_backoff=60, max_retries=5)
def send_contact_email(message_id: int) -> int:
    m = ContactMessage.objects.filter(pk=message_id).first()
    if not m:
        return 0
    body = (
        f"{m.message}\n\n"
        f"---\nFrom: {m.name} <{m.email}>\n"
        + (f"Phone: {m.phone}\n" if m.phone else "")
        + f"Topic: {m.get_topic_display()}\n"
        + (f"Account: {m.user.email}\n" if m.user_id else "Account: not signed in\n")
        + f"\nReply to this email to answer {m.name} directly.\n"
        f"Admin: {settings.SITE_URL}/admin/core/contactmessage/{m.pk}/change/\n"
    )
    email = EmailMessage(
        subject=f"[Contact] {m.subject}",
        body=body,
        to=[settings.CONTACT_EMAIL],
        reply_to=[m.email],
    )
    return email.send()
