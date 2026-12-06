"""Manuscripts sent to a journal, their authors, files and timeline.

See docs/01-domain-model.md, sections 2.3 and 3.2.
"""

import os
import uuid

from django.conf import settings
from django.db import models

from apps.core.models import Keyword, TimeStampedModel
from apps.venues.models import ArticleType, Edition, Section, Venue


class Submission(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        SUBMITTED = "submitted", "Submitted"
        SCREENING = "screening", "Editorial check"
        RETURNED = "returned_to_author", "Returned to author"
        DESK_REJECTED = "desk_rejected", "Declined without review"
        UNDER_REVIEW = "under_review", "Under review"
        REVISION_REQUESTED = "revision_requested", "Revision requested"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        COPYEDITING = "copyediting", "Copyediting"
        PROOFING = "proofing", "Proofing"
        READY = "ready", "Ready for publication"
        SENT_TO_NEPJOL = "sent_to_nepjol", "Sent to NepJOL"
        PUBLISHED = "published", "Published"
        WITHDRAWN = "withdrawn", "Withdrawn"

    # Statuses in which the author can still edit the submission.
    AUTHOR_EDITABLE = {Status.DRAFT, Status.RETURNED, Status.REVISION_REQUESTED}

    venue = models.ForeignKey(
        Venue, on_delete=models.PROTECT, related_name="submissions", verbose_name="journal"
    )
    edition = models.ForeignKey(
        Edition,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="submissions",
        verbose_name="call / issue",
        help_text="Empty for a general (rolling) submission to the journal.",
    )
    section = models.ForeignKey(
        Section, null=True, blank=True, on_delete=models.SET_NULL, related_name="submissions"
    )
    article_type = models.ForeignKey(
        ArticleType, null=True, blank=True, on_delete=models.PROTECT, related_name="submissions"
    )
    reference_code = models.CharField(max_length=30, unique=True, null=True, blank=True)
    previous_submission = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="resubmissions"
    )

    title = models.CharField(max_length=500, blank=True)
    abstract = models.TextField(blank=True)
    keywords = models.ManyToManyField(Keyword, blank=True, related_name="submissions")
    language = models.CharField(max_length=10, default="en")
    references = models.TextField(blank=True)

    submitter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="submissions"
    )
    handling_editor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="handled_submissions",
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT, db_index=True
    )
    current_round = models.PositiveSmallIntegerField(default=0)

    cover_letter = models.TextField(blank=True)
    funding_statement = models.TextField(blank=True)
    conflict_of_interest = models.TextField(blank=True)
    ethics_statement = models.TextField(blank=True)
    data_availability = models.TextField(blank=True)
    suggested_reviewers = models.JSONField(default=list, blank=True)

    declared_original = models.BooleanField(
        default=False, help_text="Original work, not under consideration elsewhere"
    )
    declared_authors_agree = models.BooleanField(
        default=False, help_text="All authors agreed to the submission"
    )
    license_agreed_at = models.DateTimeField(null=True, blank=True)

    submitted_at = models.DateTimeField(null=True, blank=True)
    revised_at = models.DateTimeField(null=True, blank=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    rejected_at = models.DateTimeField(null=True, blank=True)
    withdrawn_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-submitted_at", "-created_at"]
        indexes = [
            models.Index(fields=["venue", "status"]),
            models.Index(fields=["edition", "status"]),
            models.Index(fields=["submitter"]),
        ]

    def __str__(self) -> str:
        label = self.reference_code or f"Draft #{self.pk}"
        return f"{label}: {self.title or 'Untitled'}"

    @property
    def review_mode(self) -> str:
        return self.edition.review_mode if self.edition_id else Edition.ReviewMode.DOUBLE_BLIND

    @property
    def is_author_editable(self) -> bool:
        return self.status in self.AUTHOR_EDITABLE


class SubmissionAuthor(models.Model):
    submission = models.ForeignKey(Submission, on_delete=models.CASCADE, related_name="authors")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    order = models.PositiveSmallIntegerField(default=0)
    given_name = models.CharField(max_length=150)
    family_name = models.CharField(max_length=150, blank=True)
    email = models.EmailField()
    affiliation = models.CharField(max_length=255, blank=True)
    country = models.CharField(max_length=2, blank=True)
    orcid_id = models.CharField(max_length=19, blank=True)
    is_corresponding = models.BooleanField(default=False)

    class Meta:
        ordering = ["order", "pk"]

    def __str__(self) -> str:
        return self.full_name

    @property
    def full_name(self) -> str:
        return " ".join(p for p in [self.given_name, self.family_name] if p)


def submission_file_path(instance: "SubmissionFile", filename: str) -> str:
    ext = os.path.splitext(filename)[1].lower()[:10]
    return f"submissions/{instance.submission_id}/{uuid.uuid4().hex}{ext}"


class SubmissionFile(TimeStampedModel):
    class Kind(models.TextChoices):
        MANUSCRIPT = "manuscript", "Manuscript"
        ANONYMIZED = "anonymized_manuscript", "Anonymized manuscript"
        TITLE_PAGE = "title_page", "Title page"
        SUPPLEMENTARY = "supplementary", "Supplementary file"
        RESPONSE = "response_to_reviewers", "Response to reviewers"
        COPYRIGHT = "copyright_form", "Copyright form"
        ETHICS = "ethics_approval", "Ethics approval"
        OTHER = "other", "Other"

    submission = models.ForeignKey(Submission, on_delete=models.CASCADE, related_name="files")
    round = models.PositiveSmallIntegerField(default=0)
    kind = models.CharField(max_length=30, choices=Kind.choices)
    file = models.FileField(upload_to=submission_file_path, max_length=255)
    original_name = models.CharField(max_length=255)
    size_bytes = models.PositiveBigIntegerField(default=0)
    sha256 = models.CharField(max_length=64, blank=True)
    mime_type = models.CharField(max_length=120, blank=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+"
    )
    visible_to_authors = models.BooleanField(default=True)

    class Meta:
        ordering = ["round", "kind", "created_at"]

    def __str__(self) -> str:
        return f"{self.get_kind_display()}: {self.original_name}"


class SubmissionEvent(models.Model):
    class Visibility(models.TextChoices):
        EDITORS = "editors", "Editors only"
        AUTHORS = "editors_and_authors", "Editors and authors"

    submission = models.ForeignKey(Submission, on_delete=models.CASCADE, related_name="events")
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL
    )
    event = models.CharField(max_length=40)
    from_status = models.CharField(max_length=20, blank=True)
    to_status = models.CharField(max_length=20, blank=True)
    message = models.TextField(blank=True, help_text="Shown to the author when visible to them")
    visibility = models.CharField(
        max_length=20, choices=Visibility.choices, default=Visibility.AUTHORS
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-pk"]

    def __str__(self) -> str:
        return f"{self.submission_id} {self.event} {self.created_at:%Y-%m-%d}"


class SubmissionCounter(models.Model):
    """Per-journal, per-year sequence for reference codes (BICJOM-2027-0042)."""

    venue = models.ForeignKey(Venue, on_delete=models.CASCADE)
    year = models.PositiveIntegerField()
    last = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["venue", "year"], name="submission_counter_unique"),
        ]

    def __str__(self) -> str:
        return f"{self.venue} {self.year}: {self.last}"
