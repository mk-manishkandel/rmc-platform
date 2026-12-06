from django.urls import path

from . import views

urlpatterns = [
    path("submissions/", views.SubmissionListView.as_view(), name="submission-list"),
    path("submissions/<int:pk>/", views.SubmissionDetailView.as_view(), name="submission-detail"),
    path("submissions/<int:pk>/authors/", views.AuthorsView.as_view(), name="submission-authors"),
    path("submissions/<int:pk>/files/", views.FilesView.as_view(), name="submission-files"),
    path(
        "submissions/<int:pk>/files/<int:file_id>/",
        views.FileDetailView.as_view(),
        name="submission-file",
    ),
    path(
        "submissions/<int:pk>/files/<int:file_id>/download",
        views.FileDownloadView.as_view(),
        name="submission-file-download",
    ),
    path("submissions/<int:pk>/check/", views.CheckView.as_view(), name="submission-check"),
    path("submissions/<int:pk>/submit/", views.SubmitView.as_view(), name="submission-submit"),
    path(
        "submissions/<int:pk>/withdraw/", views.WithdrawView.as_view(), name="submission-withdraw"
    ),
    path("submissions/<int:pk>/messages/", views.MessageView.as_view(), name="submission-message"),
]
