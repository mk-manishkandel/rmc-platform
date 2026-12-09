"""Admin look and feel: sidebar, environment badge and dashboard data (Unfold theme)."""

from __future__ import annotations

from datetime import timedelta

from django.conf import settings
from django.db.models import Count, Q
from django.urls import reverse_lazy
from django.utils import timezone


def _perm(codename: str):
    return lambda request: request.user.has_perm(codename)


def _superuser(request) -> bool:
    return request.user.is_superuser


def failed_harvest_badge(request) -> str:
    from apps.publishing.models import HarvestRun

    latest = HarvestRun.objects.order_by("-started_at").first()
    return "!" if latest and latest.status in ("failed", "partial") else ""


def new_submissions_badge(request) -> str:
    from apps.submissions.models import Submission

    n = Submission.objects.filter(status=Submission.Status.SUBMITTED).count()
    return str(n) if n else ""


def new_messages_badge(request) -> str:
    from apps.core.models import ContactMessage

    n = ContactMessage.objects.filter(status=ContactMessage.Status.NEW).count()
    return str(n) if n else ""


def registrations_badge(request) -> str:
    """Abstracts to review and receipts to verify."""
    from apps.conferences.models import Registration

    S = Registration.Status
    n = Registration.objects.filter(status__in=[S.REVIEW, S.PAYMENT_REVIEW]).count()
    return str(n) if n else ""


def publications_badge(request) -> str:
    from apps.outputs.models import Publication

    n = Publication.objects.filter(status=Publication.Status.PENDING).count()
    return str(n) if n else ""


def navigation(request) -> list[dict]:
    """Sidebar grouped by task rather than by Django app."""
    link = reverse_lazy
    return [
        {
            "items": [
                {"title": "Dashboard", "icon": "space_dashboard", "link": link("admin:index")},
                {
                    "title": "View public site",
                    "icon": "open_in_new",
                    "link": settings.SITE_URL + "/",
                    "active": lambda request: False,
                },
            ],
        },
        {
            "title": "Editorial",
            "separator": True,
            "items": [
                {
                    "title": "Submissions",
                    "icon": "inbox",
                    "link": link("admin:submissions_submission_changelist"),
                    "permission": _perm("submissions.view_submission"),
                    "badge": "apps.core.admin_ui.new_submissions_badge",
                },
                {
                    "title": "Student & faculty publications",
                    "icon": "school",
                    "link": link("admin:outputs_publication_changelist"),
                    "permission": _perm("outputs.view_publication"),
                    "badge": "apps.core.admin_ui.publications_badge",
                },
                {
                    "title": "Contact messages",
                    "icon": "mail",
                    "link": link("admin:core_contactmessage_changelist"),
                    "permission": _perm("core.view_contactmessage"),
                    "badge": "apps.core.admin_ui.new_messages_badge",
                },
            ],
        },
        {
            "title": "Journals",
            "separator": True,
            "items": [
                {
                    "title": "Journals",
                    "icon": "auto_stories",
                    "link": link("admin:venues_venue_changelist"),
                    "permission": _perm("venues.view_venue"),
                },
                {
                    "title": "Issues & editions",
                    "icon": "library_books",
                    "link": link("admin:venues_edition_changelist"),
                    "permission": _perm("venues.view_edition"),
                },
                {
                    "title": "Volumes",
                    "icon": "layers",
                    "link": link("admin:venues_volume_changelist"),
                    "permission": _perm("venues.view_volume"),
                },
                {
                    "title": "Sections",
                    "icon": "segment",
                    "link": link("admin:venues_section_changelist"),
                    "permission": _perm("venues.view_section"),
                },
                {
                    "title": "Article types",
                    "icon": "category",
                    "link": link("admin:venues_articletype_changelist"),
                    "permission": _perm("venues.view_articletype"),
                },
                {
                    "title": "Editorial board",
                    "icon": "groups",
                    "link": link("admin:venues_editorialboardmember_changelist"),
                    "permission": _perm("venues.view_editorialboardmember"),
                },
            ],
        },
        {
            "title": "Conferences",
            "separator": True,
            "items": [
                {
                    "title": "Conferences",
                    "icon": "event",
                    "link": link("admin:conferences_conference_changelist"),
                    "permission": _perm("conferences.view_conference"),
                },
                {
                    "title": "Registrations",
                    "icon": "how_to_reg",
                    "link": link("admin:conferences_registration_changelist"),
                    "permission": _perm("conferences.view_registration"),
                    "badge": "apps.core.admin_ui.registrations_badge",
                },
                {
                    "title": "People and badges",
                    "icon": "badge",
                    "link": link("admin:conferences_conferenceperson_changelist"),
                    "permission": _perm("conferences.view_conferenceperson"),
                },
                {
                    "title": "Badge roles",
                    "icon": "palette",
                    "link": link("admin:conferences_badgerole_changelist"),
                    "permission": _perm("conferences.view_badgerole"),
                },
                {
                    "title": "Payment methods",
                    "icon": "qr_code_2",
                    "link": link("admin:conferences_paymentmethod_changelist"),
                    "permission": _perm("conferences.view_paymentmethod"),
                },
            ],
        },
        {
            "title": "Publishing",
            "separator": True,
            "items": [
                {
                    "title": "Articles",
                    "icon": "article",
                    "link": link("admin:publishing_article_changelist"),
                    "permission": _perm("publishing.view_article"),
                },
                {
                    "title": "Keywords",
                    "icon": "sell",
                    "link": link("admin:core_keyword_changelist"),
                    "permission": _perm("core.view_keyword"),
                },
                {
                    "title": "NepJOL sync",
                    "icon": "sync",
                    "link": link("admin:publishing_harvestrun_changelist"),
                    "permission": _perm("publishing.view_harvestrun"),
                    "badge": "apps.core.admin_ui.failed_harvest_badge",
                },
            ],
        },
        {
            "title": "People & access",
            "separator": True,
            "items": [
                {
                    "title": "Users",
                    "icon": "person",
                    "link": link("admin:accounts_user_changelist"),
                    "permission": _perm("accounts.view_user"),
                },
                {
                    "title": "Editorial roles",
                    "icon": "badge",
                    "link": link("admin:venues_roleassignment_changelist"),
                    "permission": _perm("venues.view_roleassignment"),
                },
                {
                    "title": "Email addresses",
                    "icon": "alternate_email",
                    "link": link("admin:account_emailaddress_changelist"),
                    "permission": _perm("account.view_emailaddress"),
                },
                {
                    "title": "Permission groups",
                    "icon": "shield_person",
                    "link": link("admin:auth_group_changelist"),
                    "permission": _perm("auth.view_group"),
                },
            ],
        },
        {
            "title": "System",
            "separator": True,
            "collapsible": True,
            "items": [
                {
                    "title": "Audit log",
                    "icon": "history",
                    "link": link("admin:auditlog_logentry_changelist"),
                    "permission": _superuser,
                },
                {
                    "title": "Login providers",
                    "icon": "key",
                    "link": link("admin:socialaccount_socialapp_changelist"),
                    "permission": _superuser,
                },
                {
                    "title": "Sites",
                    "icon": "language",
                    "link": link("admin:sites_site_changelist"),
                    "permission": _superuser,
                },
            ],
        },
    ]


def environment_callback(request) -> list[str]:
    if settings.DEBUG:
        return ["Development", "warning"]
    return ["Production", "success"]


def dashboard_callback(request, context: dict) -> dict:
    from apps.accounts.models import User
    from apps.publishing.models import Article, HarvestRun
    from apps.submissions.models import Submission
    from apps.venues.models import Edition, Venue

    now = timezone.now()
    month_ago = now - timedelta(days=30)
    articles = Article.objects.filter(is_public=True)
    users = User.objects.filter(is_active=True)

    new_articles = articles.filter(published_at__gte=month_ago.date()).count()
    in_progress = Edition.objects.exclude(status__in=["published", "archived"]).count()
    new_users = users.filter(date_joined__gte=month_ago).count()

    S = Submission.Status
    active = Submission.objects.exclude(
        status__in=[S.DRAFT, S.WITHDRAWN, S.REJECTED, S.DESK_REJECTED, S.PUBLISHED]
    )
    new_subs = Submission.objects.filter(status=S.SUBMITTED).count()
    context["attention"] = (
        Submission.objects.filter(status__in=[S.SUBMITTED, S.SCREENING, S.UNDER_REVIEW])
        .select_related("venue", "edition", "submitter")
        .order_by("submitted_at")[:8]
    )

    context["kpis"] = [
        {
            "label": "Submissions in progress",
            "value": active.count(),
            "icon": "inbox",
            "href": reverse_lazy("admin:submissions_submission_changelist"),
            "note": f"{new_subs} new, waiting for an editor",
        },
        {
            "label": "Published articles",
            "value": articles.count(),
            "icon": "article",
            "href": reverse_lazy("admin:publishing_article_changelist"),
            "note": f"{new_articles} in the last 30 days",
        },
        {
            "label": "Issues",
            "value": Edition.objects.filter(status="published").count(),
            "icon": "library_books",
            "href": reverse_lazy("admin:venues_edition_changelist"),
            "note": f"{in_progress} in progress",
        },
        {
            "label": "Registered users",
            "value": users.count(),
            "icon": "group",
            "href": reverse_lazy("admin:accounts_user_changelist"),
            "note": f"{new_users} joined in the last 30 days",
        },
    ]

    context["journals"] = (
        Venue.objects.filter(is_active=True)
        .annotate(
            n_articles=Count("articles", filter=Q(articles__is_public=True)),
            n_issues=Count("editions", filter=Q(editions__status="published"), distinct=True),
        )
        .order_by("name")
    )
    context["recent_articles"] = (
        articles.select_related("venue", "edition")
        .prefetch_related("authors")
        .order_by("-published_at", "-id")[:8]
    )
    context["last_harvest"] = HarvestRun.objects.select_related("venue").first()
    context["open_calls"] = Edition.objects.filter(status="cfp_open").select_related("venue")
    return context
