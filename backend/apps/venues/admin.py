from django.contrib import admin
from django.db.models import Count, Q
from django.utils.formats import date_format
from django.utils.timezone import localtime
from unfold.admin import ModelAdmin, TabularInline
from unfold.contrib.filters.admin import ChoicesDropdownFilter, RelatedDropdownFilter
from unfold.decorators import display

from .models import (
    ArticleType,
    Edition,
    EditorialBoardMember,
    RoleAssignment,
    Section,
    Venue,
    Volume,
)

EDITION_STATUS_COLOURS = {
    "draft": "",
    "cfp_open": "success",
    "cfp_closed": "warning",
    "in_production": "info",
    "published": "primary",
    "archived": "",
}


class ArticleTypeInline(TabularInline):
    model = ArticleType
    extra = 0
    tab = True
    fields = [
        "name",
        "code",
        "is_peer_reviewed",
        "author_can_submit",
        "word_limit",
        "is_active",
        "order",
    ]


class BoardInline(TabularInline):
    model = EditorialBoardMember
    extra = 0
    tab = True
    autocomplete_fields = ["user"]
    fields = ["name", "position", "affiliation", "user", "order", "is_visible"]


class SectionInline(TabularInline):
    model = Section
    extra = 0
    tab = True
    fields = ["title", "edition", "order", "is_open"]


@admin.register(Venue)
class VenueAdmin(ModelAdmin):
    list_display = ["journal", "kind", "host_label", "issues", "articles", "is_active"]
    search_fields = ["name", "short_name", "code"]
    prepopulated_fields = {"slug": ("short_name",)}
    inlines = [SectionInline, ArticleTypeInline, BoardInline]
    warn_unsaved_form = True
    fieldsets = (
        (
            "Details",
            {
                "classes": ["tab"],
                "fields": (
                    ("name", "short_name"),
                    ("code", "slug"),
                    "tagline",
                    "description",
                    "aims_and_scope",
                ),
            },
        ),
        (
            "Identity",
            {
                "classes": ["tab"],
                "fields": (
                    ("issn_print", "issn_online"),
                    ("publisher", "contact_email"),
                    ("logo", "icon"),
                    "brand_color",
                    "default_license",
                ),
            },
        ),
        (
            "NepJOL",
            {
                "classes": ["tab"],
                "description": "Where articles are published, and the feed used to import them.",
                "fields": ("publishing_host", "nepjol_path", "oai_endpoint", "doi_prefix"),
            },
        ),
        (
            "Workflow",
            {
                "classes": ["tab"],
                "fields": (
                    "accepts_rolling_submissions",
                    "require_eic_confirmation",
                    "appeal_window_days",
                    ("kind", "is_active"),
                    "settings",
                ),
            },
        ),
    )

    def get_queryset(self, request):
        return (
            super()
            .get_queryset(request)
            .annotate(
                n_articles=Count("articles", filter=Q(articles__is_public=True), distinct=True),
                n_issues=Count("editions", distinct=True),
            )
        )

    @display(description="Journal", header=True, ordering="name")
    def journal(self, obj):
        return [obj.name, obj.issn_online and f"ISSN {obj.issn_online}", obj.short_name[:3]]

    @display(description="Published on", label={"nepjol": "success", "self": "info"})
    def host_label(self, obj):
        return obj.publishing_host, obj.get_publishing_host_display()

    @display(description="Issues", ordering="n_issues")
    def issues(self, obj):
        return obj.n_issues

    @display(description="Articles", ordering="n_articles")
    def articles(self, obj):
        return obj.n_articles


@admin.register(Volume)
class VolumeAdmin(ModelAdmin):
    list_display = ["__str__", "venue", "number", "year"]
    list_filter = [("venue", RelatedDropdownFilter)]
    list_filter_submit = True


@admin.register(Edition)
class EditionAdmin(ModelAdmin):
    list_display = [
        "edition",
        "venue",
        "kind",
        "status_label",
        "n_articles",
        "cfp_closes",
        "published",
    ]
    list_filter = [
        ("venue", RelatedDropdownFilter),
        ("kind", ChoicesDropdownFilter),
        ("status", ChoicesDropdownFilter),
    ]
    list_filter_submit = True
    search_fields = ["title", "theme"]
    prepopulated_fields = {"slug": ("title",)}
    autocomplete_fields = ["copied_from"]
    warn_unsaved_form = True
    fieldsets = (
        (
            "Issue",
            {
                "classes": ["tab"],
                "fields": (
                    "venue",
                    ("volume", "number", "kind"),
                    ("title", "slug"),
                    "theme",
                    "description",
                    "cover_image",
                    "status",
                ),
            },
        ),
        (
            "Call for papers",
            {
                "classes": ["tab"],
                "fields": (("cfp_opens_at", "cfp_closes_at"), "target_publish_date"),
            },
        ),
        (
            "Peer review",
            {
                "classes": ["tab"],
                "fields": ("review_mode", ("reviewers_per_submission", "review_due_days")),
            },
        ),
        (
            "Publication",
            {
                "classes": ["tab"],
                "fields": ("published_at", "nepjol_issue_url", "copied_from", "settings"),
            },
        ),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(article_count=Count("articles"))

    @display(description="Issue", header=True, ordering="title")
    def edition(self, obj):
        return [obj.title, obj.theme]

    @display(description="Status", ordering="status", label=EDITION_STATUS_COLOURS)
    def status_label(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Articles", ordering="article_count")
    def n_articles(self, obj):
        return obj.article_count

    @display(description="Call for papers closes", ordering="cfp_closes_at", empty_value="-")
    def cfp_closes(self, obj):
        return obj.cfp_closes_at and date_format(localtime(obj.cfp_closes_at), "j M Y")

    @display(description="Published", ordering="published_at", empty_value="-")
    def published(self, obj):
        return obj.published_at and date_format(localtime(obj.published_at), "j M Y")


@admin.register(Section)
class SectionAdmin(ModelAdmin):
    list_display = ["title", "venue", "edition", "is_open", "order"]
    list_filter = [("venue", RelatedDropdownFilter)]
    list_filter_submit = True
    search_fields = ["title"]


@admin.register(ArticleType)
class ArticleTypeAdmin(ModelAdmin):
    list_display = ["name", "venue", "code", "is_peer_reviewed", "author_can_submit", "is_active"]
    list_filter = [("venue", RelatedDropdownFilter)]
    list_filter_submit = True
    search_fields = ["name", "code"]


@admin.register(EditorialBoardMember)
class EditorialBoardMemberAdmin(ModelAdmin):
    list_display = ["name", "position", "affiliation", "venue", "order", "is_visible"]
    list_filter = [("venue", RelatedDropdownFilter), "is_visible"]
    list_filter_submit = True
    list_editable = ["order", "is_visible"]
    search_fields = ["name", "affiliation"]
    autocomplete_fields = ["user"]


@admin.register(RoleAssignment)
class RoleAssignmentAdmin(ModelAdmin):
    list_display = ["user", "role_label", "venue", "edition", "section", "is_active"]
    list_filter = [
        ("role", ChoicesDropdownFilter),
        ("venue", RelatedDropdownFilter),
        "is_active",
    ]
    list_filter_submit = True
    search_fields = ["user__email", "user__given_name", "user__family_name"]
    autocomplete_fields = ["user"]

    @display(
        description="Role",
        ordering="role",
        label={
            "admin": "danger",
            "editor_in_chief": "primary",
            "managing_editor": "primary",
            "guest_editor": "info",
            "section_editor": "info",
            "reviewer_board": "success",
            "observer": "",
        },
    )
    def role_label(self, obj):
        return obj.role, obj.get_role_display()
