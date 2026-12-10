from django import forms
from django.contrib import admin, messages
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect
from django.templatetags.static import static
from django.urls import reverse
from django.utils import timezone
from django.utils.html import format_html, format_html_join
from django.utils.safestring import mark_safe
from unfold.admin import ModelAdmin, StackedInline, TabularInline
from unfold.decorators import action, display
from unfold.widgets import UnfoldAdminCheckboxSelectMultipleWidget

from apps.core.countries import COUNTRIES

from . import people as people_list
from . import registrations as flow
from .models import (
    BadgeRole,
    CommitteeMember,
    Conference,
    ConferencePerson,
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
from .widgets import ReadonlyRowsMixin, RowsWidget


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


class SessionInline(ReadonlyRowsMixin, StackedInline):
    model = Session
    rows_fields = {"papers": PAPERS}

    def formfield_for_dbfield(self, db_field, request, **kwargs):
        if db_field.name == "papers":
            kwargs["widget"] = PAPERS
            kwargs["label"] = "Other papers (typed)"
            kwargs["help_text"] = (
                "Papers not registered on the website, e.g. invited papers. "
                "Registered papers are linked above instead."
            )
        return super().formfield_for_dbfield(db_field, request, **kwargs)

    extra = 0
    tab = True
    ordering_field = "order"
    hide_ordering_field = True
    fields = [
        ("number", "when", "online"),
        "title",
        ("room", "chair", "moderator"),
        "registered",
        "papers",
        "order",
    ]
    readonly_fields = ["registered"]

    @display(description="Papers from registrations")
    def registered(self, obj):
        if not obj or not obj.pk:
            return "Save the session first; then put registered papers in it."
        regs = list(obj.registered_papers.order_by("session_order", "paper_id", "pk"))
        link = format_html(
            '<a href="{}" class="text-primary-600 underline">Arrange papers</a>',
            reverse("admin:conferences_session_change", args=[obj.pk]),
        )
        if not regs:
            return format_html(
                "None yet. Use <i>Put selected papers in a session</i> on Registrations, or {}.",
                link,
            )
        rows = format_html_join(
            "",
            "<tr><td style='padding:3px 12px 3px 0;white-space:nowrap'>{}</td>"
            "<td style='padding:3px 12px 3px 0'>{}</td>"
            "<td style='padding:3px 12px 3px 0'>{}</td>"
            "<td style='padding:3px 0;white-space:nowrap;color:{}'>{}</td></tr>",
            (
                (
                    r.paper_id or "-",
                    r.presenter,
                    r.title,
                    "#15803d" if r.status == "confirmed" else "#b45309",
                    "In the programme"
                    if r.status == "confirmed"
                    else f"{r.get_status_display()} (shown once confirmed)",
                )
                for r in regs
            ),
        )
        return format_html(
            "<table style='font-size:13px;margin-bottom:6px'>{}</table>{}"
            "<div style='font-size:12px;color:#64748b'>The website lists these first, "
            "then the rows typed below.</div>",
            rows,
            link,
        )


class PanelInline(ReadonlyRowsMixin, StackedInline):
    model = Panel
    rows_fields = {"members": PANELLISTS}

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


class LatestConferenceFilter(admin.SimpleListFilter):
    """Shows the latest conference unless another one (or all) is chosen."""

    title = "conference"
    parameter_name = "conference"

    def _conferences(self):
        if not hasattr(self, "_list"):
            self._list = list(Conference.objects.order_by("-start_date", "-pk"))
        return self._list

    def __init__(self, request, params, model, model_admin):
        self.model = model
        super().__init__(request, params, model, model_admin)

    def default(self) -> str | None:
        # The newest conference that has anything in this list, else simply the newest.
        confs = self._conferences()
        used = set(self.model.objects.values_list("conference_id", flat=True).distinct())
        pick = next((c for c in confs if c.pk in used), confs[0] if confs else None)
        return str(pick.pk) if pick else None

    def lookups(self, request, model_admin):
        return [(str(c.pk), c.short) for c in self._conferences()] + [("all", "All conferences")]

    def value(self):
        return super().value() or self.default()

    def has_output(self):
        return True

    def choices(self, changelist):
        current = self.value()
        for lookup, title in self.lookup_choices:
            yield {
                "selected": current == str(lookup),
                "query_string": changelist.get_query_string({self.parameter_name: lookup}),
                "display": title,
            }

    def queryset(self, request, queryset):
        value = self.value()
        if not value or value == "all":
            return queryset
        return queryset.filter(conference_id=value) if value.isdigit() else queryset.none()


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
        (
            "Badges",
            {
                "classes": ["tab"],
                "fields": ("badge_help", "badge_front", "badge_back"),
            },
        ),
    )
    readonly_fields = ["badge_help"]
    actions_detail = ["update_people", "preview_badges"]

    @display(description="How badges work")
    def badge_help(self, obj):
        people = (
            format_html(
                '<a href="{}?conference={}" class="text-primary-600 underline">'
                "People and badges ({})</a>",
                reverse("admin:conferences_conferenceperson_changelist"),
                obj.pk,
                obj.people.count(),
            )
            if obj and obj.pk
            else "Save the conference first."
        )
        return format_html(
            "<div style='max-width:46rem;line-height:1.6'>"
            "<p>1. Click <b>Update people list</b> (top right) to gather everyone from confirmed "
            "registrations, guests, keynotes, session chairs and moderators, panels and "
            "committees. Then open {}, tick people and choose <b>Print badges</b>: foldable A6 "
            "badges, two per A4 page, printed single-sided. Cut the page across the middle and "
            "fold each card at the fold marks like a greeting card: the details panel sits "
            "behind the front.</p>"
            "<p>2. To use your own design, upload SVG files at A6 size (105 × 148 mm), both "
            "drawn upright. Start "
            "from the built-in ones: <a href='{}' download class='text-primary-600 underline'>"
            "front</a> · <a href='{}' download class='text-primary-600 underline'>back</a>. "
            "Type these placeholders where text goes (<code>{{{{name}}}}</code> leaves out "
            "titles such as Prof. Dr., which go in <code>{{{{title}}}}</code>): "
            "<code>{{{{title}}}} {{{{name}}}} {{{{full_name}}}} {{{{role}}}} {{{{designation}}}} "
            "{{{{affiliation}}}} "
            "{{{{country}}}} {{{{paper_id}}}} {{{{paper_label}}}} {{{{paper_title}}}} "
            "{{{{code}}}} {{{{conference}}}} {{{{conference_name}}}} {{{{edition}}}} "
            "{{{{dates}}}} {{{{venue}}}} {{{{theme}}}} {{{{website}}}} {{{{session}}}} "
            "{{{{session_title}}}} {{{{session_when}}}} {{{{session_room}}}}</code>. Use "
            "<code>{{{{role_colour}}}}</code> as a fill colour; give a rectangle "
            '<code>id="qr"</code> for the QR code. Type each placeholder in one go so the '
            "editor keeps it in one piece; use common fonts (Noto Sans, DejaVu, Liberation) or "
            "convert text you don't fill in to outlines.</p>"
            "<p>3. <b>Preview badges</b> (top right) shows the design with two people.</p></div>",
            people,
            static("conferences/badge-front.svg"),
            static("conferences/badge-back.svg"),
        )

    @action(description="Update people list", url_path="update-people", icon="group_add")
    def update_people(self, request, object_id):
        conf = get_object_or_404(Conference, pk=object_id)
        n = people_list.sync(conf)
        messages.success(
            request,
            f"People list updated: {n['added']} added, {n['updated']} updated, "
            f"{n['removed']} removed; {n['total']} people in all.",
        )
        url = reverse("admin:conferences_conferenceperson_changelist")
        return redirect(f"{url}?conference={conf.pk}")

    @action(description="Preview badges", url_path="preview-badges", icon="badge")
    def preview_badges(self, request, object_id):
        from .badges import badges_pdf, sample_people

        conf = get_object_or_404(Conference, pk=object_id)
        pdf = badges_pdf(conf, sample_people(conf))
        resp = HttpResponse(pdf, content_type="application/pdf")
        resp["Content-Disposition"] = f'inline; filename="{conf.slug}-badge-preview.pdf"'
        return resp

    @display(description="Status", label={"draft": "warning", "published": "success"})
    def status_badge(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Sessions")
    def sessions_count(self, obj):
        return obj.sessions.count() or "—"


@admin.register(PaymentMethod)
class PaymentMethodAdmin(ModelAdmin):
    list_display = ["name", "qr_preview", "is_active", "staff_only"]
    search_fields = ["name"]
    fields = [
        "name",
        "qr",
        "qr_preview",
        "account_details",
        "instructions",
        "is_active",
        "staff_only",
    ]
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
        "session_short",
        "status_badge",
        "created_at",
    ]
    list_filter = [
        LatestConferenceFilter,
        "status",
        "category",
        "track",
        ("session", admin.EmptyFieldListFilter),
        "mode",
    ]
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
    list_select_related = ["user", "category", "conference", "session"]
    actions = ["accept_abstracts", "verify_payments", "mark_paid_at_desk", "put_in_session"]
    actions_detail = ["record_desk_payment"]
    warn_unsaved_form = True
    readonly_fields = [
        "reference",
        "conference",
        "participant_details",
        "category",
        "price",
        "payment_method",
        "receipt_link",
        "paid_at",
        "confirmed_at",
        "paper_link",
        "session_line",
        "authors_table",
        "price_breakdown",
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
                    ("session", "session_order"),
                    ("paper_id", "track"),
                    "title",
                    "authors_table",
                    "keywords",
                    "abstract",
                    "paper_link",
                ),
            },
        ),
        (
            "Payment",
            {
                "classes": ["tab"],
                "fields": (
                    ("price_breakdown", "amount"),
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
        return obj.price_detail

    @display(description="Fee")
    def price_breakdown(self, obj):
        who = ", ".join(a["name"] for a in obj.attending_authors) if obj.presents else ""
        return format_html(
            "{} per person × {} attending = <b>{}</b>{}",
            obj.money(obj.fee_each),
            obj.attendees,
            obj.price,
            format_html("<div style='font-size:12px;color:#64748b'>{}</div>", who) if who else "",
        )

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
            "<td style='padding:4px 12px 4px 0'>{}</td>"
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
                    "Yes" if a.get("presenter") or a.get("attending") else "No",
                )
                for a in obj.author_list
            ),
        )
        return format_html(
            "<table style='font-size:13px'><thead><tr style='color:#64748b;text-align:left'>"
            "<th>Name</th><th>Institution</th><th>Email</th><th>Phone</th><th>Attending</th>"
            "</tr></thead>"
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

    def get_form(self, request, obj=None, **kwargs):
        form = super().get_form(request, obj, **kwargs)
        field = form.base_fields.get("session")
        if field is not None:
            # Only this conference's sessions.
            field.queryset = Session.objects.filter(conference=obj.conference_id if obj else None)
        return form

    def save_model(self, request, obj, form, change):
        session_changed = change and "session" in form.changed_data
        if session_changed:
            new_session, obj.session_id = obj.session, form.initial.get("session")
        if change and "status" in form.changed_data:
            new, obj.status = obj.status, form.initial["status"]
            obj.save()
            flow.set_status(obj, new)
        else:
            super().save_model(request, obj, form, change)
        if session_changed:
            if new_session is not None and obj.status not in flow.SCHEDULABLE:
                messages.warning(
                    request, "Only accepted papers can be placed in a session; not placed."
                )
                Registration.objects.filter(pk=obj.pk).update(session=None)
            else:
                flow.place(obj, new_session)

    @display(description="Session")
    def session_short(self, obj):
        return obj.session.number if obj.session else "-"

    @admin.action(description="Put selected papers in a session…")
    def put_in_session(self, request, queryset):
        from django.template.response import TemplateResponse

        confs = set(queryset.values_list("conference_id", flat=True))
        if len(confs) != 1:
            self.message_user(
                request, "Choose papers from one conference at a time.", messages.ERROR
            )
            return None
        conf = Conference.objects.get(pk=confs.pop())
        papers = list(
            queryset.filter(status__in=flow.SCHEDULABLE, category__presents_paper=True)
            .select_related("session")
            .order_by("track", "created_at")
        )
        skipped = queryset.count() - len(papers)
        if not papers:
            self.message_user(
                request, "None of these can be placed yet: accept the abstracts first.",
                messages.ERROR,
            )  # fmt: skip
            return None
        if request.POST.get("apply"):
            session = conf.sessions.filter(pk=request.POST.get("session")).first()
            if session is None:
                self.message_user(request, "Choose a session.", messages.ERROR)
                return None
            for reg in papers:
                flow.place(reg, session)
            self.message_user(
                request,
                f"{len(papers)} paper(s) put in session {session.number}.",
                messages.SUCCESS,
            )
            return None
        return TemplateResponse(
            request,
            "admin/conferences/registration/put_in_session.html",
            {
                **self.admin_site.each_context(request),
                "title": "Put papers in a session",
                "opts": self.model._meta,
                "conference": conf,
                "sessions": conf.sessions.all(),
                "papers": papers,
                "skipped": skipped,
            },
        )

    @admin.action(description="Accept selected abstracts (asks them to pay)")
    def accept_abstracts(self, request, queryset):
        n = 0
        for reg in queryset.filter(status__in=[S.REVIEW, S.REVISION]).select_related("user"):
            flow.set_status(reg, flow.after_acceptance(reg))
            n += 1
        self.message_user(request, f"{n} abstract(s) accepted and emailed.", messages.SUCCESS)

    @admin.action(description="Paid at the desk (records payment, confirms)")
    def mark_paid_at_desk(self, request, queryset):
        n = sum(
            flow.paid_at_desk(reg, request.user)
            for reg in queryset.select_related("user", "conference", "category")
        )
        skipped = queryset.count() - n
        self.message_user(
            request,
            f"{n} registration(s) recorded as paid at the desk and confirmed."
            + (f" {skipped} skipped (only those awaiting payment can be)." if skipped else ""),
            messages.SUCCESS if n else messages.WARNING,
        )

    @action(description="Paid at desk", url_path="paid-at-desk", icon="point_of_sale")
    def record_desk_payment(self, request, object_id):
        reg = get_object_or_404(Registration, pk=object_id)
        if flow.paid_at_desk(reg, request.user):
            messages.success(
                request, f"{reg.reference}: paid at the desk ({reg.price_detail}); confirmed."
            )
        else:
            messages.warning(
                request, "Only a registration awaiting payment can be recorded as paid at desk."
            )
        return redirect(reverse("admin:conferences_registration_change", args=[reg.pk]))

    @admin.action(description="Verify selected payments (confirms registration)")
    def verify_payments(self, request, queryset):
        n = 0
        for reg in queryset.filter(status=S.PAYMENT_REVIEW).select_related("user"):
            flow.set_status(reg, S.CONFIRMED)
            n += 1
        self.message_user(request, f"{n} registration(s) confirmed and emailed.", messages.SUCCESS)


class BadgeRoleForm(forms.ModelForm):
    class Meta:
        model = BadgeRole
        fields = ["name", "colour", "order", "key"]
        widgets = {"colour": forms.TextInput(attrs={"type": "color", "style": "height:2.4rem"})}


@admin.register(BadgeRole)
class BadgeRoleAdmin(ModelAdmin):
    form = BadgeRoleForm
    list_display = ["name", "swatch", "colour", "order"]
    list_editable = ["colour", "order"]
    prepopulated_fields = {"key": ("name",)}

    def get_changelist_form(self, request, **kwargs):
        return BadgeRoleForm

    @display(description="")
    def swatch(self, obj):
        return format_html(
            '<span style="display:inline-block;width:3rem;height:1rem;border-radius:3px;'
            'background:{}"></span>',
            obj.colour,
        )


class PersonForm(forms.ModelForm):
    class Meta:
        model = ConferencePerson
        fields = [
            "conference",
            "role",
            "name",
            "designation",
            "affiliation",
            "country",
            "email",
            "paper_id",
            "paper_title",
            "keep_edits",
        ]

    def clean(self):
        data = super().clean()
        from .models import person_key

        conf, name = data.get("conference"), data.get("name")
        if conf and name:
            key = person_key(name) or name.lower()
            clash = ConferencePerson.objects.filter(conference=conf, key=key)
            if self.instance.pk:
                clash = clash.exclude(pk=self.instance.pk)
            if self.instance.pk and not self.instance.is_manual:
                key = self.instance.key  # names of listed people may be corrected freely
                clash = clash.none()
            if clash.exists():
                raise forms.ValidationError(f"{name} is already on this conference's list.")
        return data


@admin.register(ConferencePerson)
class ConferencePersonAdmin(ModelAdmin):
    form = PersonForm
    list_display = ["person", "role_badge", "designation", "conference", "printed"]
    list_filter = [
        LatestConferenceFilter,
        "role",
        ("badge_printed_at", admin.EmptyFieldListFilter),
        "is_manual",
    ]
    search_fields = ["name", "affiliation", "designation", "email", "paper_id"]
    list_select_related = ["role", "conference", "registration"]
    list_per_page = 200
    actions = ["print_badges", "clear_printed"]
    readonly_fields = ["code_display", "source_list", "registration_link", "badge_printed_at"]
    fieldsets = (
        (
            None,
            {
                "fields": (
                    ("conference", "role"),
                    "name",
                    ("designation", "affiliation"),
                    ("country", "email"),
                    ("paper_id", "paper_title"),
                    "keep_edits",
                )
            },
        ),
        (
            "From",
            {"fields": ("code_display", "source_list", "registration_link", "badge_printed_at")},
        ),
    )

    def save_model(self, request, obj, form, change):
        if not change:
            obj.is_manual = True
        elif not obj.is_manual and form.changed_data and "keep_edits" not in form.changed_data:
            obj.keep_edits = True  # corrected by hand: keep it that way
        super().save_model(request, obj, form, change)

    @display(description="Name", header=True)
    def person(self, obj):
        return obj.name, obj.affiliation

    @display(description="Role")
    def role_badge(self, obj):
        return format_html(
            '<span style="display:inline-block;padding:1px 8px;border-radius:999px;'
            'color:#fff;font-size:12px;background:{}">{}</span>',
            obj.role.colour,
            obj.role.name,
        )

    @display(description="Printed", boolean=True)
    def printed(self, obj):
        return bool(obj.badge_printed_at)

    @display(description="Badge code")
    def code_display(self, obj):
        return obj.code if obj.pk else "-"

    @display(description="Roles found")
    def source_list(self, obj):
        if obj.is_manual:
            return "Added by hand"
        return format_html_join(mark_safe("<br>"), "{}", ((x,) for x in obj.sources)) or "-"

    @display(description="Registration")
    def registration_link(self, obj):
        if not obj.registration_id:
            return "-"
        return format_html(
            '<a href="{}" class="text-primary-600 underline">{}</a>',
            reverse("admin:conferences_registration_change", args=[obj.registration_id]),
            obj.registration.reference,
        )

    @admin.action(description="Print badges (foldable A6, two per A4 page)")
    def print_badges(self, request, queryset):
        from .badges import badges_pdf

        confs = set(queryset.values_list("conference_id", flat=True))
        if len(confs) != 1:
            self.message_user(
                request, "Choose people from one conference at a time.", messages.ERROR
            )
            return None
        people = list(queryset.select_related("role", "conference", "registration"))
        people.sort(key=lambda p: (p.role.order, p.name.lower()))
        conf = people[0].conference
        pdf = badges_pdf(conf, people)
        queryset.update(badge_printed_at=timezone.now())
        resp = HttpResponse(pdf, content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="{conf.slug}-badges.pdf"'
        return resp

    @admin.action(description="Mark as not printed")
    def clear_printed(self, request, queryset):
        n = queryset.update(badge_printed_at=None)
        self.message_user(request, f"{n} marked as not printed.", messages.SUCCESS)


class RegisteredPaperForm(forms.ModelForm):
    remove = forms.BooleanField(required=False, label="Take out")

    class Meta:
        model = Registration
        fields = ["session_order", "paper_id"]


class RegisteredPaperInline(TabularInline):
    model = Registration
    fk_name = "session"
    form = RegisteredPaperForm
    verbose_name = "registered paper"
    verbose_name_plural = "Papers from registrations"
    show_title = False
    extra = 0
    max_num = 0
    can_delete = False
    ordering = ["session_order", "paper_id", "pk"]
    fields = [
        "session_order",
        "paper_id",
        "reference_link",
        "presenter",
        "title",
        "state",
        "remove",
    ]
    readonly_fields = ["reference_link", "presenter", "title", "state"]

    @display(description="Reference")
    def reference_link(self, obj):
        return format_html(
            '<a href="{}" class="text-primary-600 underline">{}</a>',
            reverse("admin:conferences_registration_change", args=[obj.pk]),
            obj.reference,
        )

    @display(description="Status")
    def state(self, obj):
        if obj.status == Registration.Status.CONFIRMED:
            return "In the programme"
        return format_html("<span style='color:#b45309'>{}</span>", obj.get_status_display())


class AddPapersForm(forms.ModelForm):
    add = forms.ModelMultipleChoiceField(
        queryset=Registration.objects.none(),
        required=False,
        label="Add accepted papers",
        help_text="Accepted papers of this conference that are not in a session yet. "
        "Tick the ones to add; they go to the end of the session.",
        widget=UnfoldAdminCheckboxSelectMultipleWidget,
    )

    class Meta:
        model = Session
        fields = ["number", "title", "when", "room", "chair", "moderator", "online"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        conf = self.instance.conference_id
        self.fields["add"].queryset = Registration.objects.filter(
            conference_id=conf,
            session__isnull=True,
            status__in=flow.SCHEDULABLE,
            category__presents_paper=True,
        ).order_by("track", "created_at")
        self.fields["add"].label_from_instance = lambda r: (
            f"{r.reference} · {r.presenter} · {r.title[:80]}"
            + (f" · {r.track}" if r.track else "")
            + ("" if r.status == "confirmed" else " (awaiting payment)")
        )


@admin.register(Session)
class SessionAdmin(ModelAdmin):
    """A session's own page, to arrange the papers linked from registrations."""

    form = AddPapersForm
    inlines = [RegisteredPaperInline]
    list_display = ["number", "title", "conference", "when", "room"]
    list_filter = [LatestConferenceFilter]
    search_fields = ["number", "title"]
    fieldsets = (
        (None, {"fields": (("number", "when", "online"), "title", ("room", "chair", "moderator"))}),
        ("Add papers", {"fields": ("add",)}),
    )

    def has_add_permission(self, request):
        return False  # sessions are added on the conference page

    def save_formset(self, request, form, formset, change):
        if formset.model is not Registration:
            return super().save_formset(request, form, formset, change)
        formset.save(commit=False)  # sets the lists the admin's change log reads
        for f in formset.forms:
            reg = f.instance
            if f.cleaned_data.get("remove"):
                flow.place(Registration.objects.get(pk=reg.pk), None)
            elif f.has_changed():
                reg.save(update_fields=["session_order", "paper_id"])
                if reg.status == Registration.Status.CONFIRMED:
                    flow.refresh_people(reg)
        for reg in form.cleaned_data.get("add") or []:
            flow.place(reg, form.instance)
