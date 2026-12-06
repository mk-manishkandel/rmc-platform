from celery import shared_task
from django.core.mail import send_mail


@shared_task(autoretry_for=(Exception,), retry_backoff=60, max_retries=5)
def send_email(subject: str, body: str, to: list[str]) -> int:
    if not to:
        return 0
    return send_mail(subject, body, None, to)
