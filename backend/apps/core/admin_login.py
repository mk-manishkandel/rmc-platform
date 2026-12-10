"""Django admin login with a lockout, so staff passwords cannot be guessed at speed.

allauth's login limits cover the frontend only; /admin/login/ goes straight to Django.
Failures are counted per email and per client IP in the cache; past the limit the form
refuses every attempt (right password included) until the window ends.
"""

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ValidationError
from unfold.forms import AuthenticationForm as UnfoldAuthenticationForm

from .net import client_ip

LOCKED_MESSAGE = "Too many failed sign-in attempts. Please wait {minutes} minutes and try again."


def _keys(request, username: str) -> list[tuple[str, int]]:
    keys = [
        (
            f"admin-login:user:{(username or '').strip().lower()}",
            settings.ADMIN_LOGIN_MAX_FAILURES,
        )
    ]
    ip = client_ip(request) if request else None
    if ip:
        keys.append((f"admin-login:ip:{ip}", settings.ADMIN_LOGIN_MAX_FAILURES_PER_IP))
    return keys


def is_locked(request, username: str) -> bool:
    return any(cache.get(key, 0) >= limit for key, limit in _keys(request, username))


def record_failure(request, username: str) -> None:
    window = settings.ADMIN_LOGIN_LOCKOUT_SECONDS
    for key, _ in _keys(request, username):
        if cache.add(key, 1, window):
            continue
        try:
            cache.incr(key)
        except ValueError:  # expired between add() and incr()
            cache.set(key, 1, window)


# Built on Unfold's form, not Django's: the theme styles only its own inputs, and the
# plain ones render invisible on its login page.
class LockoutAdminAuthenticationForm(UnfoldAuthenticationForm):
    def clean(self):
        username = self.data.get("username", "")
        if is_locked(self.request, username):
            minutes = max(1, settings.ADMIN_LOGIN_LOCKOUT_SECONDS // 60)
            raise ValidationError(LOCKED_MESSAGE.format(minutes=minutes), code="locked")
        try:
            return super().clean()
        except ValidationError:
            record_failure(self.request, username)
            raise
