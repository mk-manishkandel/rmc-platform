from django.contrib import admin
from django.utils.html import format_html
from unfold.admin import ModelAdmin, StackedInline, TabularInline
from unfold.decorators import display

from apps.core.countries import COUNTRIES

from .models import (
    CommitteeMember,
    Conference,
    Document,
    Guest,
    Panel,
    Photo,
    ProgramItem,
    Session,
    Speaker,
    Stat,
)
from .widgets import RowsWidget


class Inline(TabularInline):
    extra = 0
    tab = True
    ordering_field = "order"
    hide_ordering_field = True


class StatInline(Inline):
    model = Stat
    fields = ["value", "label", "order"]


class GuestInline(Inline):
    model = Guest
    fields = ["name", "role", "affiliation", "photo", "order"]


class SpeakerInline(Inline):
    model = Speaker
    fields = ["name", "role", "affiliation", "photo", "order"]


class CommitteeInline(Inline):
    model = CommitteeMember
    verbose_name_plural = "committees"
    fields = ["committee", "name", "role", "affiliation", "photo", "order"]


class ProgramInline(Inline):
    model = ProgramItem
    verbose_name_plural = "programme"
    fields = ["day", "time", "item", "who", "order"]


# Presenter's country. Nepal and India first: most presenters come from there.
COUNTRY_CHOICES = ["Nepal", "India", "──────────"] + sorted(
    (n for n in COUNTRIES.values() if n not in ("Nepal", "India")), key=str.casefold
)

PAPERS = RowsWidget(
    [
        ("Paper ID", "optional", "6rem"),
        ("Presenter", "Who presents", "28%"),
        ("Authors", "if more than the presenter", ""),
        ("Country", "—", "11rem", COUNTRY_CHOICES),
        ("Title", "Paper title", ""),  # on its own line under the others
    ],
    item="paper",
    wide_last=True,
)
PANELLISTS = RowsWidget(
    [("Name", "Prof. Dr. …", "40%"), ("Affiliation", "University, country", "")],
    item="panellist",
)


class SessionInline(StackedInline):
    model = Session

    def formfield_for_dbfield(self, db_field, request, **kwargs):
        if db_field.name == "papers":
            kwargs["widget"] = PAPERS
        return super().formfield_for_dbfield(db_field, request, **kwargs)

    extra = 0
    tab = True
    ordering_field = "order"
    hide_ordering_field = True
    fields = [
        ("number", "when", "online"),
        "title",
        ("room", "chair", "moderator"),
        "papers",
        "order",
    ]


class PanelInline(StackedInline):
    model = Panel

    def formfield_for_dbfield(self, db_field, request, **kwargs):
        if db_field.name == "members":
            kwargs["widget"] = PANELLISTS
        return super().formfield_for_dbfield(db_field, request, **kwargs)

    extra = 0
    tab = True
    ordering_field = "order"
    hide_ordering_field = True
    fields = [("title", "when"), "moderator", "text", "members", "order"]


class PhotoInline(Inline):
    model = Photo
    verbose_name_plural = "photo gallery"
    fields = ["preview", "image", "caption", "order"]
    readonly_fields = ["preview"]

    @display(description="")
    def preview(self, obj):
        if not obj.pk or not obj.image:
            return ""
        return format_html('<img src="{}" style="height:56px;border-radius:4px">', obj.image.url)


class DocumentInline(Inline):
    model = Document
    verbose_name_plural = "proceedings and documents"
    fields = ["label", "note", "file", "url", "order"]


@admin.register(Conference)
class ConferenceAdmin(ModelAdmin):
    list_display = ["short", "edition", "start_date", "status_badge", "sessions_count"]
    list_filter = ["status"]
    search_fields = ["name", "short", "edition", "theme"]
    prepopulated_fields = {"slug": ("short",)}
    warn_unsaved_form = True
    save_on_top = True
    inlines = [
        StatInline,
        GuestInline,
        SpeakerInline,
        ProgramInline,
        SessionInline,
        PanelInline,
        CommitteeInline,
        PhotoInline,
        DocumentInline,
    ]
    fieldsets = (
        (
            "Details",
            {
                "classes": ["tab"],
                "fields": (
                    "status",
                    ("edition", "short", "slug"),
                    "name",
                    ("start_date", "dates"),
                    "venue",
                    "theme",
                    "support",
                ),
            },
        ),
        (
            "About",
            {
                "classes": ["tab"],
                "fields": ("summary", "topics", "objectives", "plenary_title", "team", "source"),
            },
        ),
    )

    @display(description="Status", label={"draft": "warning", "published": "success"})
    def status_badge(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Sessions")
    def sessions_count(self, obj):
        return obj.sessions.count() or "—"
