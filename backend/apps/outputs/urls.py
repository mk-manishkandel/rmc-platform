from django.urls import path

from .api import MyPublication, MyPublications, PublicationList

urlpatterns = [
    path("publications/", PublicationList.as_view(), name="publication-list"),
    path("my-publications/", MyPublications.as_view(), name="my-publications"),
    path("my-publications/<int:pk>/", MyPublication.as_view(), name="my-publication"),
]
