from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.http import JsonResponse
from django.urls import path
from django.utils import timezone
from django.utils.html import format_html
from unfold.admin import ModelAdmin
from unfold.decorators import display

from . import lookup, services
from .models import Publication

S = Publication.Status


@admin.register(Publication)
class PublicationAdmin(ModelAdmin):
    list_display = ["title_short", "authors_short", "role_badge", "kind", "year", "status_badge"]
    list_filter = ["status", "role", "kind", "year"]
    search_fields = [
        "title",
        "authors",
        "venue",
        "keywords",
        "student_id",
        "student_email",
        "submitted_by__email",
    ]
    list_per_page = 50
    actions = ["approve", "reject"]
    readonly_fields = ["submitted_by", "link_out", "reviewed_by", "reviewed_at", "created_at"]
    fieldsets = (
        (
            "Review",
            {
                "fields": (
                    ("status", "reviewed_by", "reviewed_at"),
                    "admin_note",
                    ("submitted_by", "created_at"),
                )
            },
        ),
        (
            "Publication",
            {
                "fields": (
                    ("kind", "year"),
                    "title",
                    "authors",
                    "venue",
                    ("volume", "issue", "pages"),
                    ("doi", "url"),
                    "link_out",
                    "indexed_in",
                    "abstract",
                    "keywords",
                )
            },
        ),
        (
            "Author",
            {
                "fields": (
                    ("role", "programme"),
                    ("student_id", "student_email", "semester"),
                )
            },
        ),
    )

    class Media:
        js = ["outputs/doi-fill.js"]

    def get_urls(self):
        extra = [
            path(
                "doi-lookup/",
                self.admin_site.admin_view(self.doi_lookup),
                name="outputs_publication_doi_lookup",
            )
        ]
        return extra + super().get_urls()

    def doi_lookup(self, request):
        """The same Crossref lookup as the public form, for the admin's Fill in button."""
        if not (self.has_add_permission(request) or self.has_change_permission(request)):
            raise PermissionDenied
        try:
            return JsonResponse(lookup.crossref(request.GET.get("doi", "")))
        except lookup.LookupFailed as e:
            return JsonResponse({"detail": str(e)}, status=400)

    @display(description="Title", ordering="title")
    def title_short(self, obj):
        return obj.title if len(obj.title) < 90 else obj.title[:87] + "…"

    @display(description="Authors")
    def authors_short(self, obj):
        return obj.authors if len(obj.authors) < 50 else obj.authors[:47] + "…"

    @display(description="As", label=True)
    def role_badge(self, obj):
        return obj.get_role_display()

    @display(
        description="Status",
        ordering="status",
        label={S.PENDING: "warning", S.APPROVED: "success", S.REJECTED: "danger"},
    )
    def status_badge(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Open")
    def link_out(self, obj):
        if not obj.link:
            return "—"
        return format_html('<a href="{}" target="_blank" rel="noopener">{}</a>', obj.link, obj.link)

    @admin.action(description="Approve and show on the website")
    def approve(self, request, queryset):
        n = 0
        for pub in queryset.exclude(status=S.APPROVED):
            services.review(pub, S.APPROVED, request.user)
            n += 1
        self.message_user(
            request, f"{n} approved; the authors have been emailed.", messages.SUCCESS
        )

    @admin.action(description="Reject (open one to add a note for the author first)")
    def reject(self, request, queryset):
        n = 0
        for pub in queryset.exclude(status=S.REJECTED):
            services.review(pub, S.REJECTED, request.user)
            n += 1
        self.message_user(
            request, f"{n} rejected; the authors have been emailed.", messages.WARNING
        )

    def save_model(self, request, obj, form, change):
        obj.clean()
        decided = "status" in form.changed_data and obj.status != S.PENDING
        if decided or (not change and obj.status != S.PENDING):
            obj.reviewed_by = request.user
            obj.reviewed_at = timezone.now()
        super().save_model(request, obj, form, change)
        if decided:
            services.notify_author(obj)
