from django.urls import path

from .api import DoiLookup, MyPublication, MyPublications, OrcidImport, PublicationList

urlpatterns = [
    path("publications/", PublicationList.as_view(), name="publication-list"),
    path("my-publications/", MyPublications.as_view(), name="my-publications"),
    path("my-publications/lookup/", DoiLookup.as_view(), name="publication-doi-lookup"),
    path("my-publications/orcid/", OrcidImport.as_view(), name="publication-orcid-import"),
    path("my-publications/<int:pk>/", MyPublication.as_view(), name="my-publication"),
]
