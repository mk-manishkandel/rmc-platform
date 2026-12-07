from django.urls import path

from . import registration_api as reg
from .api import ConferenceDetailView, ConferenceListView

urlpatterns = [
    path("conferences/", ConferenceListView.as_view(), name="conference-list"),
    path("conferences/<slug:slug>/", ConferenceDetailView.as_view(), name="conference-detail"),
    path(
        "conferences/<slug:slug>/registration/",
        reg.RegistrationInfoView.as_view(),
        name="conference-registration",
    ),
    path(
        "conferences/<slug:slug>/register/",
        reg.MyRegistrations.as_view(),
        name="conference-register",
    ),
    path("registrations/", reg.MyRegistrations.as_view(), name="registration-list"),
    path("registrations/<int:pk>/", reg.RegistrationDetail.as_view(), name="registration-detail"),
    path("registrations/<int:pk>/payment/", reg.PaymentView.as_view(), name="registration-payment"),
    path("registrations/<int:pk>/paper/", reg.PaperView.as_view(), name="registration-paper"),
    path(
        "registrations/<int:pk>/attendance/",
        reg.AttendanceView.as_view(),
        name="registration-attendance",
    ),
    path(
        "registrations/<int:pk>/withdraw/", reg.WithdrawView.as_view(), name="registration-withdraw"
    ),
    path(
        "registrations/<int:pk>/calendar.ics",
        reg.CalendarView.as_view(),
        name="registration-calendar",
    ),
    path(
        "registrations/<int:pk>/files/<str:kind>",
        reg.FileView.as_view(),
        name="registration-file",
    ),
]
