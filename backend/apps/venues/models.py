"""Journals (and later conferences), their volumes, editions, sections and roles.

See docs/01-domain-model.md, section 2.2.
"""

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel

from .validators import validate_logo


class Venue(TimeStampedModel):
    """Something that publishes: a journal, or (later) a conference series."""

    class Kind(models.TextChoices):
        JOURNAL = "journal", "Journal"
        CONFERENCE = "conference", "Conference"

    class PublishingHost(models.TextChoices):
        NEPJOL = "nepjol", "NepJOL"
        SELF = "self", "This platform"

    class License(models.TextChoices):
        CC_BY_4 = "CC-BY-4.0", "CC BY 4.0"
        CC_BY_NC_4 = "CC-BY-NC-4.0", "CC BY-NC 4.0"

    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.JOURNAL)
    name = models.CharField(max_length=255)
    short_name = models.CharField(max_length=30, help_text="e.g. BIC JoM")
    code = models.CharField(
        max_length=12, unique=True, help_text="Prefix for submission codes, e.g. BICJOM"
    )
    slug = models.SlugField(unique=True, help_text="URL segment, e.g. bic-jom")
    tagline = models.CharField(max_length=255, blank=True)
    description = models.TextField(blank=True)
    aims_and_scope = models.TextField(blank=True)
    issn_print = models.CharField(max_length=9, blank=True)
    issn_online = models.CharField(max_length=9, blank=True)
    publisher = models.CharField(max_length=255, default="Research Management Cell, BIC")
    contact_email = models.EmailField(blank=True)
    logo = models.FileField(
        upload_to="venues/",
        blank=True,
        validators=[validate_logo],
        help_text="Full logo with the journal name. SVG preferred; PNG, JPEG or WebP also work.",
    )
    icon = models.FileField(
        upload_to="venues/",
        blank=True,
        validators=[validate_logo],
        help_text="Square mark without text, used where space is small. SVG preferred.",
    )
    brand_color = models.CharField(max_length=7, default="#1e3a8a")
    default_license = models.CharField(
        max_length=20, choices=License.choices, default=License.CC_BY_4
    )

    publishing_host = models.CharField(
        max_length=10, choices=PublishingHost.choices, default=PublishingHost.NEPJOL
    )
    nepjol_path = models.CharField(max_length=60, blank=True, help_text="e.g. bicjom")
    oai_endpoint = models.URLField(blank=True)
    doi_prefix = models.CharField(max_length=20, blank=True)

    accepts_rolling_submissions = models.BooleanField(default=True)
    require_eic_confirmation = models.BooleanField(default=True)
    appeal_window_days = models.PositiveSmallIntegerField(default=30)
    settings = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "journal"

    def __str__(self) -> str:
        return self.short_name or self.name

    @property
    def nepjol_url(self) -> str:
        return f"https://www.nepjol.info/index.php/{self.nepjol_path}" if self.nepjol_path else ""


class Volume(TimeStampedModel):
    venue = models.ForeignKey(
        Venue, on_delete=models.CASCADE, related_name="volumes", verbose_name="journal"
    )
    number = models.PositiveIntegerField()
    year = models.PositiveIntegerField()
    title = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-year", "-number"]
        constraints = [
            models.UniqueConstraint(fields=["venue", "number"], name="volume_number_unique"),
            models.UniqueConstraint(fields=["venue", "year"], name="volume_year_unique"),
        ]

    def __str__(self) -> str:
        return f"{self.venue} Vol. {self.number} ({self.year})"


class Edition(TimeStampedModel):
    """An issue (regular or special) of a journal, or one year's conference."""

    class Kind(models.TextChoices):
        REGULAR = "regular", "Regular issue"
        SPECIAL = "special", "Special edition"
        CONFERENCE = "conference", "Conference"

    class ReviewMode(models.TextChoices):
        DOUBLE_BLIND = "double_blind", "Double-blind"
        SINGLE_BLIND = "single_blind", "Single-blind"
        OPEN = "open", "Open"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        CFP_OPEN = "cfp_open", "Call for papers open"
        CFP_CLOSED = "cfp_closed", "Call for papers closed"
        IN_PRODUCTION = "in_production", "In production"
        PUBLISHED = "published", "Published"
        ARCHIVED = "archived", "Archived"

    venue = models.ForeignKey(
        Venue, on_delete=models.CASCADE, related_name="editions", verbose_name="journal"
    )
    volume = models.ForeignKey(
        Volume, null=True, blank=True, on_delete=models.PROTECT, related_name="editions"
    )
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.REGULAR)
    number = models.PositiveIntegerField(null=True, blank=True, help_text="Issue number")
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=120)
    theme = models.CharField(max_length=255, blank=True)
    description = models.TextField(blank=True)
    cover_image = models.ImageField(upload_to="editions/", blank=True)
    review_mode = models.CharField(
        max_length=20, choices=ReviewMode.choices, default=ReviewMode.DOUBLE_BLIND
    )
    reviewers_per_submission = models.PositiveSmallIntegerField(default=2)
    review_due_days = models.PositiveSmallIntegerField(default=21)
    cfp_opens_at = models.DateTimeField(null=True, blank=True)
    cfp_closes_at = models.DateTimeField(null=True, blank=True)
    target_publish_date = models.DateField(null=True, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    copied_from = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="copies"
    )
    nepjol_issue_url = models.URLField(blank=True)
    settings = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-published_at", "-created_at"]
        verbose_name = "issue"
        constraints = [
            models.UniqueConstraint(fields=["venue", "slug"], name="edition_slug_unique"),
        ]

    def __str__(self) -> str:
        return self.title

    def clean(self):
        if self.volume_id and self.volume.venue_id != self.venue_id:
            raise ValidationError("The volume belongs to a different journal.")
        if self.cfp_opens_at and self.cfp_closes_at and self.cfp_closes_at <= self.cfp_opens_at:
            raise ValidationError("The call for papers must close after it opens.")

    @property
    def is_accepting_submissions(self) -> bool:
        now = timezone.now()
        return (
            self.status == self.Status.CFP_OPEN
            and (self.cfp_opens_at is None or self.cfp_opens_at <= now)
            and (self.cfp_closes_at is None or now < self.cfp_closes_at)
        )


class Section(TimeStampedModel):
    """A journal section (permanent when `edition` is empty) or a track of one edition."""

    venue = models.ForeignKey(
        Venue, on_delete=models.CASCADE, related_name="sections", verbose_name="journal"
    )
    edition = models.ForeignKey(
        Edition, null=True, blank=True, on_delete=models.CASCADE, related_name="sections"
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=0)
    is_open = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "title"]

    def __str__(self) -> str:
        return self.title


class ArticleType(TimeStampedModel):
    venue = models.ForeignKey(
        Venue, on_delete=models.CASCADE, related_name="article_types", verbose_name="journal"
    )
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=10, blank=True, help_text="NepJOL section code, e.g. ART")
    word_limit = models.PositiveIntegerField(null=True, blank=True)
    is_peer_reviewed = models.BooleanField(default=True)
    author_can_submit = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "name"]
        constraints = [
            models.UniqueConstraint(fields=["venue", "name"], name="article_type_unique"),
        ]

    def __str__(self) -> str:
        return self.name


class RoleAssignment(TimeStampedModel):
    """Who can do what, where. 'Author' is not a role (see the domain model)."""

    class Role(models.TextChoices):
        ADMIN = "admin", "Admin"
        EDITOR_IN_CHIEF = "editor_in_chief", "Editor-in-Chief"
        MANAGING_EDITOR = "managing_editor", "Managing Editor"
        GUEST_EDITOR = "guest_editor", "Guest Editor"
        SECTION_EDITOR = "section_editor", "Section Editor"
        REVIEWER_BOARD = "reviewer_board", "Reviewer Board"
        COPYEDITOR = "copyeditor", "Copyeditor"
        LAYOUT_EDITOR = "layout_editor", "Layout Editor"
        OBSERVER = "observer", "Observer (read-only)"

    EDITOR_ROLES = {
        Role.EDITOR_IN_CHIEF,
        Role.MANAGING_EDITOR,
        Role.GUEST_EDITOR,
        Role.SECTION_EDITOR,
    }

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="role_assignments"
    )
    venue = models.ForeignKey(
        Venue, on_delete=models.CASCADE, related_name="role_assignments", verbose_name="journal"
    )
    edition = models.ForeignKey(
        Edition, null=True, blank=True, on_delete=models.CASCADE, related_name="role_assignments"
    )
    section = models.ForeignKey(
        Section, null=True, blank=True, on_delete=models.CASCADE, related_name="role_assignments"
    )
    role = models.CharField(max_length=30, choices=Role.choices)
    is_active = models.BooleanField(default=True)
    starts_on = models.DateField(null=True, blank=True)
    ends_on = models.DateField(null=True, blank=True)

    class Meta:
        verbose_name = "editorial role"
        constraints = [
            models.UniqueConstraint(
                fields=["user", "venue", "edition", "section", "role"],
                name="role_assignment_unique",
                nulls_distinct=False,
            ),
        ]

    def __str__(self) -> str:
        scope = self.edition or self.venue
        return f"{self.user.full_name}: {self.get_role_display()} ({scope})"

    def clean(self):
        if self.role == self.Role.GUEST_EDITOR and not self.edition_id:
            raise ValidationError("A guest editor must be assigned to an edition.")
        if self.role == self.Role.SECTION_EDITOR and not self.section_id:
            raise ValidationError("A section editor must be assigned to a section.")


class EditorialBoardMember(TimeStampedModel):
    """Public editorial board listing (separate from permissions)."""

    venue = models.ForeignKey(
        Venue, on_delete=models.CASCADE, related_name="board_members", verbose_name="journal"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    name = models.CharField(max_length=255)
    position = models.CharField(max_length=120, help_text="e.g. Chief Editor, Editor")
    affiliation = models.CharField(max_length=255, blank=True)
    order = models.PositiveIntegerField(default=0)
    is_visible = models.BooleanField(default=True)

    class Meta:
        ordering = ["order", "name"]
        verbose_name = "editorial board member"

    def __str__(self) -> str:
        return f"{self.name} ({self.position})"
