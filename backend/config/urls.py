from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import IsAdminUser

from apps.accounts.views import MeView
from apps.core.admin_login import LockoutAdminAuthenticationForm
from apps.core.contact import ContactView
from apps.core.views import HealthView
from apps.venues.views import public_media

admin.site.site_header = "RMC Platform administration"
admin.site.site_title = "RMC admin"
admin.site.login_form = LockoutAdminAuthenticationForm


class StaffUnlessDebug(IsAdminUser):
    """The API map helps attackers as much as developers: staff only outside DEBUG."""

    def has_permission(self, request, view):
        return settings.DEBUG or super().has_permission(request, view)


DOCS_PERMISSIONS = [StaffUnlessDebug]

api_v1 = [
    path("me/", MeView.as_view(), name="me"),
    path("contact/", ContactView.as_view(), name="contact"),
    path("", include("apps.venues.urls")),
    path("", include("apps.publishing.urls")),
    path("", include("apps.submissions.urls")),
    path("", include("apps.conferences.urls")),
    path("", include("apps.outputs.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health", HealthView.as_view(), name="health"),
    path("api/v1/", include(api_v1)),
    # Authentication API for the frontend (django-allauth headless)
    path("api/auth/", include("allauth.headless.urls")),
    # OAuth callbacks for Google / ORCID
    path("api/accounts/", include("allauth.urls")),
    path(
        "api/schema/",
        SpectacularAPIView.as_view(permission_classes=DOCS_PERMISSIONS),
        name="schema",
    ),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema", permission_classes=DOCS_PERMISSIONS),
        name="api-docs",
    ),
]

# Journal logos, issue covers and conference photos are public. Nothing else under MEDIA_ROOT is:
# manuscripts are served only through the submissions API, after a permission check.
urlpatterns += [
    re_path(
        r"^api/media/(?P<folder>venues|editions|conferences)/(?P<path>[^/]+)$",
        public_media,
        name="public-media",
    ),
]
