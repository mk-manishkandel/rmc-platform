from django.conf import settings
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.accounts.views import MeView
from apps.core.views import HealthView

admin.site.site_header = "RMC Platform administration"
admin.site.site_title = "RMC admin"

api_v1 = [
    path("me/", MeView.as_view(), name="me"),
    path("", include("apps.venues.urls")),
    path("", include("apps.publishing.urls")),
    path("", include("apps.submissions.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health", HealthView.as_view(), name="health"),
    path("api/v1/", include(api_v1)),
    # Authentication API for the frontend (django-allauth headless)
    path("api/auth/", include("allauth.headless.urls")),
    # OAuth callbacks for Google / ORCID
    path("api/accounts/", include("allauth.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="api-docs"),
]

if settings.DEBUG:
    from django.conf.urls.static import static

    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
