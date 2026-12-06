"""Core admin, plus re-registration of third-party admins with the Unfold theme."""

from django.contrib import admin
from django.contrib.auth.admin import GroupAdmin as BaseGroupAdmin
from django.contrib.auth.models import Group
from django.contrib.sites.admin import SiteAdmin as BaseSiteAdmin
from django.contrib.sites.models import Site
from unfold.admin import ModelAdmin

from .models import Keyword


@admin.register(Keyword)
class KeywordAdmin(ModelAdmin):
    search_fields = ["name"]
    list_display = ["name", "slug"]


def _retheme(model, base_admin):
    """Re-register a third-party model so its admin pages use the Unfold theme."""
    if admin.site.is_registered(model):
        admin.site.unregister(model)
    admin.site.register(model, type(f"Themed{base_admin.__name__}", (base_admin, ModelAdmin), {}))


_retheme(Group, BaseGroupAdmin)
_retheme(Site, BaseSiteAdmin)

try:  # allauth
    from allauth.account.admin import EmailAddressAdmin
    from allauth.account.models import EmailAddress
    from allauth.socialaccount.admin import SocialAccountAdmin, SocialAppAdmin, SocialTokenAdmin
    from allauth.socialaccount.models import SocialAccount, SocialApp, SocialToken

    _retheme(EmailAddress, EmailAddressAdmin)
    _retheme(SocialApp, SocialAppAdmin)
    _retheme(SocialAccount, SocialAccountAdmin)
    _retheme(SocialToken, SocialTokenAdmin)
except ImportError:  # pragma: no cover
    pass

try:  # django-auditlog
    from auditlog.admin import LogEntryAdmin
    from auditlog.models import LogEntry

    _retheme(LogEntry, LogEntryAdmin)
except ImportError:  # pragma: no cover
    pass
