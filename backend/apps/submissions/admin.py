from django import forms
from django.contrib import admin, messages
from django.utils.html import format_html, format_html_join
from unfold.admin import ModelAdmin, TabularInline
from unfold.contrib.filters.admin import ChoicesDropdownFilter, RelatedDropdownFilter
from unfold.decorators import display
from unfold.widgets import UnfoldAdminSelectWidget, UnfoldAdminTextareaWidget

from . import services
from .models import Submission, SubmissionAuthor

STATUS_COLOURS = {
    "draft": "",
    "submitted": "warning",
    "screening": "info",
    "returned_to_author": "warning",
    "desk_rejected": "danger",
    "under_review": "info",
    "revision_requested": "warning",
    "accepted": "success",
    "rejected": "danger",
    "copyediting": "primary",
    "proofing": "primary",
    "ready": "primary",
    "sent_to_nepjol": "primary",
    "published": "success",
    "withdrawn": "",
}


class SubmissionAdminForm(forms.ModelForm):
    """Adds an 'editorial action' to the change form: move to a new status, with a message."""

    move_to = forms.ChoiceField(
        required=False,
        label="Move to",
        widget=UnfoldAdminSelectWidget,
        help_text="The author is emailed about every status change.",
    )
    message_to_author = forms.CharField(
        required=False,
        label="Message to the author",
        widget=UnfoldAdminTextareaWidget(attrs={"rows": 5}),
        help_text="Included in the email and shown on the author's submission page.",
    )

    class Meta:
        model = Submission
        fields = ["handling_editor", "edition", "section", "article_type"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        status = self.instance.status if self.instance.pk else ""
        targets = services.EDITOR_TRANSITIONS.get(status, [])
        labels = dict(Submission.Status.choices)
        self.fields["move_to"].choices = [("", "No change")] + [(t, labels[t]) for t in targets]

    def clean(self):
        data = super().clean()
        needs_message = {
            Submission.Status.RETURNED,
            Submission.Status.REVISION_REQUESTED,
            Submission.Status.DESK_REJECTED,
            Submission.Status.REJECTED,
        }
        if data.get("move_to") in needs_message and not data.get("message_to_author", "").strip():
            self.add_error("message_to_author", "Explain the decision to the author.")
        return data


class AuthorInline(TabularInline):
    model = SubmissionAuthor
    extra = 0
    tab = True
    fields = [
        "order",
        "given_name",
        "family_name",
        "email",
        "affiliation",
        "country",
        "orcid_id",
        "is_corresponding",
    ]


@admin.register(Submission)
class SubmissionAdmin(ModelAdmin):
    form = SubmissionAdminForm
    list_display = [
        "submission",
        "venue",
        "call",
        "article_type",
        "status_label",
        "submitted_at",
        "handling_editor",
    ]
    list_filter = [
        ("status", ChoicesDropdownFilter),
        ("venue", RelatedDropdownFilter),
        ("edition", RelatedDropdownFilter),
        ("article_type", RelatedDropdownFilter),
    ]
    list_filter_submit = True
    list_select_related = ["venue", "edition", "article_type", "submitter", "handling_editor"]
    search_fields = [
        "reference_code",
        "title",
        "submitter__email",
        "authors__family_name",
        "authors__email",
    ]
    autocomplete_fields = ["handling_editor"]
    inlines = [AuthorInline]
    warn_unsaved_form = True
    readonly_fields = [
        "reference_code",
        "status_label",
        "venue",
        "submitter",
        "title",
        "abstract",
        "keyword_list",
        "language",
        "references",
        "cover_letter",
        "funding_statement",
        "conflict_of_interest",
        "ethics_statement",
        "data_availability",
        "declarations",
        "submitted_at",
        "revised_at",
        "accepted_at",
        "rejected_at",
        "current_round",
        "withdrawn_reason",
        "file_list",
        "timeline",
    ]
    fieldsets = (
        (
            "Editorial action",
            {
                "classes": ["tab"],
                "fields": (
                    ("reference_code", "status_label"),
                    "move_to",
                    "message_to_author",
                    "handling_editor",
                    ("edition", "section", "article_type"),
                ),
            },
        ),
        (
            "Manuscript",
            {
                "classes": ["tab"],
                "fields": ("title", "abstract", "keyword_list", "language", "file_list"),
            },
        ),
        (
            "Statements",
            {
                "classes": ["tab"],
                "fields": (
                    "declarations",
                    "conflict_of_interest",
                    "funding_statement",
                    "ethics_statement",
                    "data_availability",
                    "cover_letter",
                    "references",
                ),
            },
        ),
        (
            "History",
            {
                "classes": ["tab"],
                "fields": (
                    ("venue", "submitter"),
                    ("submitted_at", "revised_at"),
                    ("accepted_at", "rejected_at"),
                    "current_round",
                    "withdrawn_reason",
                    "timeline",
                ),
            },
        ),
    )

    def get_queryset(self, request):
        return super().get_queryset(request).exclude(status=Submission.Status.DRAFT)

    def has_add_permission(self, request):
        return False  # submissions come from authors on the website

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        target = form.cleaned_data.get("move_to")
        if target:
            try:
                services.editor_transition(
                    obj, target, request.user, form.cleaned_data.get("message_to_author", "")
                )
            except services.WorkflowError as e:
                messages.error(request, str(e))
            else:
                obj.refresh_from_db()
                messages.success(
                    request, f"Moved to “{obj.get_status_display()}”. The author has been emailed."
                )

    # --- display helpers -----------------------------------------------------

    @display(description="Submission", header=True, ordering="reference_code")
    def submission(self, obj):
        authors = ", ".join(a.full_name for a in obj.authors.all()[:3])
        return [f"{obj.reference_code} · {obj.title}", authors]

    @display(description="Call", ordering="edition__title", empty_value="General")
    def call(self, obj):
        return obj.edition.title if obj.edition_id else None

    @display(description="Status", ordering="status", label=STATUS_COLOURS)
    def status_label(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Keywords")
    def keyword_list(self, obj):
        return ", ".join(obj.keywords.values_list("name", flat=True)) or "-"

    @display(description="Declarations")
    def declarations(self, obj):
        rows = [
            ("Original work, not under review elsewhere", obj.declared_original),
            ("All authors agree to the submission", obj.declared_authors_agree),
            ("Accepted the open-access licence", bool(obj.license_agreed_at)),
        ]
        return format_html_join(
            "", "<div>{} {}</div>", (("✔" if ok else "✘", text) for text, ok in rows)
        )

    @display(description="Files")
    def file_list(self, obj):
        files = obj.files.all()
        if not files:
            return "-"
        return format_html_join(
            "",
            '<div style="padding:4px 0">Round {} · {} · {} ({} KB) · '
            '<a href="/view/submissions/{}/files/{}" target="_blank" rel="noopener" '
            'style="text-decoration:underline">View</a> · '
            '<a href="/api/v1/submissions/{}/files/{}/download" style="text-decoration:underline">'
            "Download</a></div>",
            (
                (
                    f.round,
                    f.get_kind_display(),
                    f.original_name,
                    f.size_bytes // 1024,
                    obj.pk,
                    f.pk,
                    obj.pk,
                    f.pk,
                )
                for f in files
            ),
        )

    @display(description="Timeline")
    def timeline(self, obj):
        events = obj.events.select_related("actor")
        if not events:
            return "-"
        return format_html_join(
            "",
            '<div style="padding:6px 0;border-bottom:1px solid rgba(0,0,0,.06)">'
            "<strong>{}</strong> · {}{}<br><span style='opacity:.7'>{}</span></div>",
            (
                (
                    e.created_at.strftime("%d %b %Y, %H:%M"),
                    (e.actor.full_name or e.actor.email) if e.actor else "System",
                    format_html(" → {}", Submission.Status(e.to_status).label)
                    if e.to_status
                    else "",
                    e.message,
                )
                for e in events
            ),
        )
