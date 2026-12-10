from allauth.account.adapter import DefaultAccountAdapter
from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from django.core.exceptions import PermissionDenied

from apps.core.net import client_ip


class AccountAdapter(DefaultAccountAdapter):
    """Rate-limit logins and signups by the visitor's real IP, as the rest of the API does."""

    def get_client_ip(self, request):
        ip = client_ip(request)
        if not ip:
            raise PermissionDenied("Unable to determine client IP address")
        return ip


class SocialAccountAdapter(DefaultSocialAccountAdapter):
    """Fill profile fields from Google / ORCID on first login."""

    def populate_user(self, request, sociallogin, data):
        user = super().populate_user(request, sociallogin, data)
        user.given_name = user.given_name or data.get("first_name") or ""
        user.family_name = user.family_name or data.get("last_name") or ""
        if not user.given_name:
            name = (data.get("name") or "").strip()
            user.given_name = name or (data.get("email") or "").split("@")[0]
        if sociallogin.account.provider == "orcid":
            user.orcid_id = sociallogin.account.uid
        return user
