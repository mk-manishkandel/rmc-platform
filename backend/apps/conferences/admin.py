from django import forms
from django.contrib import admin, messages
from django.utils.html import format_html, format_html_join
from django.utils.safestring import mark_safe
from unfold.admin import ModelAdmin, StackedInline, TabularInline
from unfold.decorators import display

from apps.core.countries import COUNTRIES

from . import registrations as flow
from .models import (
    CommitteeMember,
    Conference,
    Document,
    FeeCategory,
    Guest,
    Panel,
    PaymentMethod,
    Photo,
    ProgramItem,
    Registration,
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


class FeeInline(Inline):
    model = FeeCategory
    fields = [
        "name",
        "description",
        "amount",
        "currency",
        "presents_paper",
        "payment_methods",
        "is_active",
        "order",
    ]
    autocomplete_fields = ["payment_methods"]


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
        FeeInline,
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
                    ("start_date", "end_date"),
                    "dates",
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
        (
            "Registration",
            {
                "classes": ["tab"],
                "description": "Fee categories are on the Registration fees tab.",
                "fields": (
                    "registration_open",
                    "registration_note",
                    ("abstract_deadline", "abstract_words"),
                    "full_paper",
                    "notify_email",
                ),
            },
        ),
    )

    @display(description="Status", label={"draft": "warning", "published": "success"})
    def status_badge(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Sessions")
    def sessions_count(self, obj):
        return obj.sessions.count() or "—"


@admin.register(PaymentMethod)
class PaymentMethodAdmin(ModelAdmin):
    list_display = ["name", "qr_preview", "is_active"]
    search_fields = ["name"]
    fields = ["name", "qr", "qr_preview", "account_details", "instructions", "is_active"]
    readonly_fields = ["qr_preview"]

    @display(description="QR")
    def qr_preview(self, obj):
        if not obj.pk or not obj.qr:
            return "-"
        return format_html('<img src="{}" style="height:96px;border-radius:4px">', obj.qr.url)


S = Registration.Status
STATUS_COLOURS = {
    S.REVIEW: "info",
    S.REVISION: "warning",
    S.REJECTED: "danger",
    S.PAYMENT_DUE: "warning",
    S.PAYMENT_REVIEW: "info",
    S.CONFIRMED: "success",
    S.WITHDRAWN: "danger",
}


class RegistrationForm(forms.ModelForm):
    class Meta:
        model = Registration
        fields = ["status"]  # the admin adds the rest from its fieldsets

    def clean_status(self):
        new = self.cleaned_data["status"]
        reg = self.instance
        if new != Registration.Status.WITHDRAWN and reg.status == Registration.Status.WITHDRAWN:
            if reg.has_other_active():
                raise forms.ValidationError(
                    "This person has registered again since withdrawing. "
                    "Use their newer registration instead."
                )
        return new


@admin.register(Registration)
class RegistrationAdmin(ModelAdmin):
    form = RegistrationForm
    list_display = [
        "reference",
        "participant",
        "category",
        "short_title",
        "status_badge",
        "created_at",
    ]
    list_filter = ["conference", "status", "category", "mode"]
    search_fields = [
        "reference",
        "title",
        "presenter",
        "authors",
        "user__email",
        "user__given_name",
        "user__family_name",
        "transaction_id",
    ]
    list_select_related = ["user", "category", "conference"]
    actions = ["accept_abstracts", "verify_payments"]
    warn_unsaved_form = True
    readonly_fields = [
        "reference",
        "conference",
        "participant_details",
        "category",
        "price",
        "payment_method",
        "transaction_id",
        "receipt_link",
        "paid_at",
        "confirmed_at",
        "paper_link",
        "session_line",
        "authors_table",
        "created_at",
    ]
    fieldsets = (
        (
            "Decision",
            {
                "classes": ["tab"],
                "fields": (
                    ("reference", "conference"),
                    "status",
                    "note",
                    "internal_notes",
                ),
                "description": "Changing the status emails the participant, "
                "with the message below if you write one.",
            },
        ),
        (
            "Participant",
            {
                "classes": ["tab"],
                "fields": (
                    "participant_details",
                    ("category", "price"),
                    ("phone", "country", "mode"),
                    ("affiliation", "designation"),
                    "created_at",
                ),
            },
        ),
        (
            "Paper",
            {
                "classes": ["tab"],
                "fields": (
                    ("paper_id", "track"),
                    "title",
                    "authors_table",
                    "keywords",
                    "abstract",
                    "paper_link",
                    "session_line",
                ),
            },
        ),
        (
            "Payment",
            {
                "classes": ["tab"],
                "fields": (
                    ("payment_method", "transaction_id"),
                    "receipt_link",
                    ("paid_at", "confirmed_at"),
                ),
            },
        ),
    )

    def has_add_permission(self, request):
        return False  # participants register on the website

    @display(description="Participant", header=True)
    def participant(self, obj):
        return obj.user.full_name or obj.user.email, obj.user.email

    @display(description="Title")
    def short_title(self, obj):
        t = obj.title or "-"
        return t if len(t) < 70 else t[:67] + "…"

    @display(description="Status", label=STATUS_COLOURS)
    def status_badge(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Fee")
    def price(self, obj):
        return obj.price

    @display(description="Account")
    def participant_details(self, obj):
        return format_html(
            '{} &lt;<a href="mailto:{}">{}</a>&gt;',
            obj.user.full_name,
            obj.user.email,
            obj.user.email,
        )

    def _file(self, obj, kind, name):
        if not name:
            return "-"
        return format_html(
            '<a href="/api/v1/registrations/{}/files/{}" target="_blank" '
            'class="text-primary-600 underline">{}</a>',
            obj.pk,
            kind,
            name,
        )

    @display(description="Receipt")
    def receipt_link(self, obj):
        return self._file(obj, "receipt", obj.receipt_name if obj.receipt else "")

    @display(description="Full paper")
    def paper_link(self, obj):
        return self._file(obj, "paper", obj.full_paper_name if obj.full_paper else "")

    @display(description="Authors")
    def authors_table(self, obj):
        if not obj.author_list:
            return "-"
        rows = format_html_join(
            "",
            "<tr><td style='padding:4px 12px 4px 0'>{}{}</td>"
            "<td style='padding:4px 12px 4px 0'>{}</td>"
            "<td style='padding:4px 12px 4px 0'><a href='mailto:{}'>{}</a></td>"
            "<td style='padding:4px 0'>{}</td></tr>",
            (
                (
                    a.get("name", ""),
                    mark_safe(" <b style='color:#16a34a'>(presenter)</b>")
                    if a.get("presenter")
                    else "",
                    a.get("affiliation", ""),
                    a.get("email", ""),
                    a.get("email", ""),
                    a.get("phone", "") or "-",
                )
                for a in obj.author_list
            ),
        )
        return format_html(
            "<table style='font-size:13px'><thead><tr style='color:#64748b;text-align:left'>"
            "<th>Name</th><th>Institution</th><th>Email</th><th>Phone</th></tr></thead>"
            "<tbody>{}</tbody></table>",
            rows,
        )

    @display(description="Line for a session's papers")
    def session_line(self, obj):
        if not obj.title:
            return "-"
        return format_html(
            '<code style="user-select:all;white-space:normal">{}</code>'
            '<div style="font-size:12px;color:#64748b;margin-top:4px">'
            "Copy into a session's papers (set the Paper ID first).</div>",
            obj.session_line(),
        )

    def save_model(self, request, obj, form, change):
        if change and "status" in form.changed_data:
            new, obj.status = obj.status, form.initial["status"]
            obj.save()
            flow.set_status(obj, new)
        else:
            super().save_model(request, obj, form, change)

    @admin.action(description="Accept selected abstracts (asks them to pay)")
    def accept_abstracts(self, request, queryset):
        n = 0
        for reg in queryset.filter(status__in=[S.REVIEW, S.REVISION]).select_related("user"):
            flow.set_status(reg, flow.after_acceptance(reg))
            n += 1
        self.message_user(request, f"{n} abstract(s) accepted and emailed.", messages.SUCCESS)

    @admin.action(description="Verify selected payments (confirms registration)")
    def verify_payments(self, request, queryset):
        n = 0
        for reg in queryset.filter(status=S.PAYMENT_REVIEW).select_related("user"):
            flow.set_status(reg, S.CONFIRMED)
            n += 1
        self.message_user(request, f"{n} registration(s) confirmed and emailed.", messages.SUCCESS)
