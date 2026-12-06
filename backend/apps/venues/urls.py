from django.urls import path

from .views import EditionDetailView, EditionListView, VenueDetailView, VenueListView

urlpatterns = [
    path("journals/", VenueListView.as_view(), name="venue-list"),
    path("journals/<slug:venue>/", VenueDetailView.as_view(), name="venue-detail"),
    path("journals/<slug:venue>/editions/", EditionListView.as_view(), name="edition-list"),
    path(
        "journals/<slug:venue>/editions/<slug:edition>/",
        EditionDetailView.as_view(),
        name="edition-detail",
    ),
]
