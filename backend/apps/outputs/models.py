"""Papers that BIC students and faculty published elsewhere, listed on the site once approved."""

import re

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel

DOI_PREFIX = re.compile(r"^(?:https?://(?:dx\.)?doi\.org/|doi:\s*)", re.I)


def clean_doi(raw: str) -> str:
    return DOI_PREFIX.sub("", (raw or "").strip()).strip()


class Publication(TimeStampedModel):
    class Role(models.TextChoices):
        STUDENT = "student", "Student"
        FACULTY = "faculty", "Faculty"
        STAFF = "staff", "Staff"
        ALUMNI = "alumni", "Alumni"

    class Kind(models.TextChoices):
        JOURNAL = "journal_article", "Journal article"
        CONFERENCE = "conference_paper", "Conference paper"
        CASE_STUDY = "case_study", "Case study"
        CHAPTER = "book_chapter", "Book chapter"
        BOOK = "book", "Book"
        REPORT = "report", "Report or working paper"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        PENDING = "pending", "Waiting for approval"
        APPROVED = "approved", "Approved (public)"
        REJECTED = "rejected", "Not approved"

    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
        related_name="listed_publications",
    )
    role = models.CharField(
        "submitted as", max_length=20, choices=Role.choices, default=Role.FACULTY
    )
    programme = models.CharField(
        "programme or department",
        max_length=120,
        blank=True,
        help_text="e.g. MBA, BBA, Faculty of Management",
    )
    # Students and alumni: so the RMC can check they study (or studied) at BIC. Not public.
    student_id = models.CharField("student ID", max_length=40, blank=True)
    student_email = models.EmailField("student email", blank=True)
    semester = models.CharField(max_length=20, blank=True)

    kind = models.CharField("type", max_length=20, choices=Kind.choices, default=Kind.JOURNAL)
    title = models.CharField(max_length=500)
    authors = models.CharField(
        max_length=1000, help_text="All authors in the order printed, separated by commas"
    )
    venue = models.CharField(
        "published in",
        max_length=300,
        help_text="Journal, conference proceedings or publisher",
    )
    year = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1950), MaxValueValidator(2100)]
    )
    volume = models.CharField(max_length=30, blank=True)
    issue = models.CharField(max_length=30, blank=True)
    pages = models.CharField(max_length=30, blank=True)
    doi = models.CharField("DOI", max_length=200, blank=True)
    url = models.URLField("link", max_length=500, blank=True)
    indexed_in = models.CharField(
        max_length=200, blank=True, help_text="e.g. Scopus, Web of Science, NepJOL, DOAJ"
    )
    abstract = models.TextField(blank=True)
    keywords = models.CharField(max_length=300, blank=True)

    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    admin_note = models.TextField(
        "note to the author",
        blank=True,
        help_text="Shown to the person who added it, e.g. why it was not approved",
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-year", "-created_at"]
        verbose_name = "student or faculty publication"
        verbose_name_plural = "student and faculty publications"

    def __str__(self) -> str:
        return self.title

    STUDENT_FIELDS = ("student_id", "student_email", "programme", "semester")
    # BIC programmes and how many terms each has: MBA runs in trimesters, the rest in semesters.
    PROGRAMMES = {
        "BBA": 8,
        "BBA-Finance": 8,
        "BBA-BI": 8,
        "BCSIT": 8,
        "BHM": 8,
        "BCIS": 8,
        "MBA": 6,
    }

    @property
    def term_label(self) -> str:
        return "trimester" if self.programme == "MBA" else "semester"

    def clean(self):
        self.doi = clean_doi(self.doi)
        errors = {}
        if not (self.doi or self.url):
            errors["doi"] = "Give the DOI or a link to the published paper."
        if self.role in (self.Role.STUDENT, self.Role.ALUMNI):
            for f in self.STUDENT_FIELDS:
                if not str(getattr(self, f) or "").strip():
                    errors[f] = "Required for students and alumni."
            terms = self.PROGRAMMES.get(self.programme)
            if self.programme and terms is None:
                errors["programme"] = "Choose a BIC programme."
            elif (
                terms
                and self.semester
                and self.semester not in {str(n) for n in range(1, terms + 1)}
            ):
                errors["semester"] = f"Choose a {self.term_label} from 1 to {terms}."
        else:
            # Only students and alumni give these.
            self.student_id = self.student_email = self.semester = ""
        if errors:
            raise ValidationError(errors)
        if self.year and self.year > timezone.now().year + 1:
            raise ValidationError({"year": "The year is in the future."})

    @property
    def link(self) -> str:
        return f"https://doi.org/{self.doi}" if self.doi else self.url
