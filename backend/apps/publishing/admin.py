from django.contrib import admin, messages
from django.shortcuts import redirect
from django.urls import reverse
from django.utils.html import format_html
from unfold.admin import ModelAdmin, TabularInline
from unfold.contrib.filters.admin import ChoicesDropdownFilter, RelatedDropdownFilter
from unfold.decorators import action, display

from apps.venues.models import Venue

from .models import Article, ArticleAuthor, HarvestRun
from .oai import harvest_venue


class AuthorInline(TabularInline):
    model = ArticleAuthor
    extra = 0
    tab = True
    fields = [
        "order",
        "given_name",
        "family_name",
        "affiliation",
        "orcid_id",
        "email",
        "is_corresponding",
    ]


@admin.register(Article)
class ArticleAdmin(ModelAdmin):
    list_display = ["article", "edition", "pages", "doi_link", "source_label", "is_public"]
    list_filter = [
        ("venue", RelatedDropdownFilter),
        ("edition", RelatedDropdownFilter),
        ("source", ChoicesDropdownFilter),
        ("status", ChoicesDropdownFilter),
        "is_public",
    ]
    list_filter_submit = True
    list_select_related = ["edition", "venue"]
    search_fields = ["title", "doi", "authors__family_name", "authors__given_name"]
    autocomplete_fields = ["keywords"]
    inlines = [AuthorInline]
    readonly_fields = ["view_count", "download_count", "oai_identifier", "source"]
    warn_unsaved_form = True
    fieldsets = (
        (
            "Article",
            {
                "classes": ["tab"],
                "fields": (
                    ("venue", "edition"),
                    ("section", "article_type"),
                    "title",
                    "slug",
                    "abstract",
                    "keywords",
                    "language",
                ),
            },
        ),
        (
            "Publication",
            {
                "classes": ["tab"],
                "fields": (
                    ("first_page", "last_page", "order"),
                    ("received_at", "revised_at"),
                    ("accepted_at", "published_at"),
                    ("license", "status", "version"),
                    "rights",
                    "is_public",
                ),
            },
        ),
        (
            "Links & files",
            {
                "classes": ["tab"],
                "fields": ("doi", "nepjol_url", "nepjol_pdf_url", "legacy_url", "pdf"),
            },
        ),
        ("References", {"classes": ["tab"], "fields": ("references",)}),
        (
            "Source & stats",
            {
                "classes": ["tab"],
                "fields": ("source", "oai_identifier", ("view_count", "download_count")),
            },
        ),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).prefetch_related("authors")

    @display(description="Article", header=True, ordering="title")
    def article(self, obj):
        authors = ", ".join(a.full_name for a in obj.authors.all())
        return [obj.title, authors]

    @display(description="DOI", ordering="doi")
    def doi_link(self, obj):
        if not obj.doi:
            return "-"
        return format_html(
            '<a href="{}" target="_blank" rel="noopener">{}</a>', obj.doi_url, obj.doi
        )

    @display(
        description="Source",
        ordering="source",
        label={"platform": "primary", "nepjol_import": "success", "manual_import": "info"},
    )
    def source_label(self, obj):
        return obj.source, {
            "platform": "Platform",
            "nepjol_import": "NepJOL",
            "manual_import": "Manual",
        }[obj.source]


@admin.register(HarvestRun)
class HarvestRunAdmin(ModelAdmin):
    list_display = [
        "venue",
        "started_at",
        "status_label",
        "records_seen",
        "created",
        "updated",
        "deleted",
        "duration",
    ]
    list_filter = [("venue", RelatedDropdownFilter), ("status", ChoicesDropdownFilter)]
    list_filter_submit = True
    readonly_fields = [f.name for f in HarvestRun._meta.fields]
    actions_list = ["sync_now"]

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    @display(
        description="Result",
        ordering="status",
        label={"success": "success", "partial": "warning", "failed": "danger", "running": "info"},
    )
    def status_label(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Took")
    def duration(self, obj):
        if not obj.finished_at:
            return "-"
        return f"{(obj.finished_at - obj.started_at).total_seconds():.0f} s"

    @action(description="Sync from NepJOL now", icon="sync", permissions=["sync"])
    def sync_now(self, request):
        venues = Venue.objects.filter(is_active=True).exclude(oai_endpoint="")
        for venue in venues:
            run = harvest_venue(venue, incremental=False)
            level = messages.SUCCESS if run.status == "success" else messages.WARNING
            messages.add_message(
                request,
                level,
                f"{venue}: {run.get_status_display().lower()}, {run.records_seen} records, "
                f"{run.created} new, {run.updated} updated, {run.deleted} removed.",
            )
        if not venues:
            messages.info(request, "No journal has a NepJOL feed configured.")
        return redirect(reverse("admin:publishing_harvestrun_changelist"))

    def has_sync_permission(self, request):
        return request.user.has_perm("publishing.view_harvestrun") and request.user.is_staff
