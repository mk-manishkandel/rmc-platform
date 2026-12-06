from django.urls import path

from .views import ArticleDetailView, ArticleListView, ArticlePdfView

urlpatterns = [
    path("journals/<slug:venue>/articles/", ArticleListView.as_view(), name="article-list"),
    path(
        "journals/<slug:venue>/articles/<slug:article>/",
        ArticleDetailView.as_view(),
        name="article-detail",
    ),
    path(
        "journals/<slug:venue>/articles/<slug:article>/pdf",
        ArticlePdfView.as_view(),
        name="article-pdf",
    ),
]
