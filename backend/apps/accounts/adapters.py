from allauth.socialaccount.adapter import DefaultSocialAccountAdapter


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
