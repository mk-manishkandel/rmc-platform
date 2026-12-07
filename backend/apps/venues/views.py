from pathlib import Path

from django.conf import settings
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.views.decorators.cache import cache_control
from django.views.static import serve
from rest_framework import generics
from rest_framework.permissions import AllowAny

from .models import Edition, Venue
from .serializers import (
    EditionDetailSerializer,
    EditionSummarySerializer,
    VenueDetailSerializer,
    VenueListSerializer,
)

PUBLIC_EDITION_STATUSES = [Edition.Status.PUBLISHED, Edition.Status.ARCHIVED]


def public_venues():
    return Venue.objects.filter(is_active=True).annotate(
        article_count=Count("articles", filter=Q(articles__is_public=True))
    )


class VenueListView(generics.ListAPIView):
    """All active journals."""

    serializer_class = VenueListSerializer
    permission_classes = [AllowAny]
    pagination_class = None

    def get_queryset(self):
        return public_venues()


class VenueDetailView(generics.RetrieveAPIView):
    serializer_class = VenueDetailSerializer
    permission_classes = [AllowAny]
    lookup_field = "slug"
    lookup_url_kwarg = "venue"

    def get_queryset(self):
        return public_venues()


class EditionListView(generics.ListAPIView):
    """Published editions of one journal (the archive)."""

    serializer_class = EditionSummarySerializer
    permission_classes = [AllowAny]
    pagination_class = None

    def get_queryset(self):
        venue = get_object_or_404(Venue, slug=self.kwargs["venue"], is_active=True)
        return (
            venue.editions.filter(status__in=PUBLIC_EDITION_STATUSES)
            .select_related("volume")
            .annotate(article_count=Count("articles", filter=Q(articles__is_public=True)))
            .order_by("-volume__year", "-volume__number", "-number", "-published_at")
        )


class EditionDetailView(generics.RetrieveAPIView):
    serializer_class = EditionDetailSerializer
    permission_classes = [AllowAny]
    lookup_field = "slug"
    lookup_url_kwarg = "edition"

    def get_queryset(self):
        return Edition.objects.filter(
            venue__slug=self.kwargs["venue"],
            venue__is_active=True,
            status__in=PUBLIC_EDITION_STATUSES + [Edition.Status.CFP_OPEN],
        ).select_related("volume")


@cache_control(public=True, max_age=86400)
def public_media(request, folder, path):
    """Serve journal logos, issue covers and conference photos, which are public.

    The URL pattern only admits those folders; nothing else in MEDIA_ROOT
    (manuscripts above all) is reachable here.
    """
    response = serve(request, path, document_root=Path(settings.MEDIA_ROOT) / folder)
    # Belt and braces for SVG: even if one slipped past the upload check, nothing runs.
    # (PDFs, i.e. conference proceedings, are left alone: the header breaks browser viewers.)
    if not path.lower().endswith(".pdf"):
        response["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'"
    response["X-Content-Type-Options"] = "nosniff"
    return response
