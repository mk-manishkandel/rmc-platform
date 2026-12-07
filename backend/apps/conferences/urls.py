from django.urls import path

from .api import ConferenceDetailView, ConferenceListView

urlpatterns = [
    path("conferences/", ConferenceListView.as_view(), name="conference-list"),
    path("conferences/<slug:slug>/", ConferenceDetailView.as_view(), name="conference-detail"),
]
