from django.db.models import F, Q
from django.http import FileResponse, Http404, HttpResponseRedirect
from django.shortcuts import get_object_or_404
from rest_framework import generics
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from .models import Article
from .serializers import ArticleDetailSerializer, ArticleListSerializer


def public_articles(venue_slug: str):
    return (
        Article.objects.filter(venue__slug=venue_slug, venue__is_active=True, is_public=True)
        .select_related("venue", "edition__volume", "article_type")
        .prefetch_related("authors", "keywords")
    )


class ArticleListView(generics.ListAPIView):
    """Articles of a journal. Filters: ?edition=<slug>, ?q=<search>."""

    serializer_class = ArticleListSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = public_articles(self.kwargs["venue"])
        edition = self.request.query_params.get("edition")
        if edition:
            qs = qs.filter(edition__slug=edition).order_by("order", "first_page", "title")
            self.pagination_class = None
        else:
            qs = qs.order_by("-published_at", "edition", "order")
        q = (self.request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(
                Q(title__icontains=q)
                | Q(abstract__icontains=q)
                | Q(keywords__name__icontains=q)
                | Q(authors__family_name__icontains=q)
                | Q(authors__given_name__icontains=q)
            ).distinct()
        return qs

    def paginate_queryset(self, queryset):
        if self.request.query_params.get("edition"):
            return None
        return super().paginate_queryset(queryset)


class ArticleDetailView(generics.RetrieveAPIView):
    serializer_class = ArticleDetailSerializer
    permission_classes = [AllowAny]
    lookup_field = "slug"
    lookup_url_kwarg = "article"

    def get_queryset(self):
        return public_articles(self.kwargs["venue"])

    def retrieve(self, request, *args, **kwargs):
        response = super().retrieve(request, *args, **kwargs)
        Article.objects.filter(pk=self.get_object().pk).update(view_count=F("view_count") + 1)
        return response


class ArticlePdfView(APIView):
    """Download: local PDF if we host it, otherwise redirect to the official NepJOL copy."""

    permission_classes = [AllowAny]

    def get(self, request, venue, article):
        art = get_object_or_404(public_articles(venue), slug=article)
        Article.objects.filter(pk=art.pk).update(download_count=F("download_count") + 1)
        if art.pdf:
            return FileResponse(
                art.pdf.open("rb"), content_type="application/pdf", filename=f"{art.slug}.pdf"
            )
        if art.nepjol_pdf_url:
            return HttpResponseRedirect(art.nepjol_pdf_url)
        raise Http404("No PDF available")
