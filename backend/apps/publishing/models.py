"""Published articles (from NepJOL, imports, or the platform) and harvest logs.

See docs/01-domain-model.md, sections 2.8 and 2.8a.
"""

from django.db import models
from django.utils.text import slugify

from apps.core.models import Keyword, TimeStampedModel
from apps.venues.models import ArticleType, Edition, Section, Venue


class Article(TimeStampedModel):
    class Source(models.TextChoices):
        PLATFORM = "platform", "RMC platform workflow"
        NEPJOL_IMPORT = "nepjol_import", "Imported from NepJOL"
        MANUAL_IMPORT = "manual_import", "Imported manually (CSV/PDF)"

    class Status(models.TextChoices):
        PUBLISHED = "published", "Published"
        CORRECTED = "corrected", "Corrected"
        RETRACTED = "retracted", "Retracted"

    venue = models.ForeignKey(
        Venue, on_delete=models.PROTECT, related_name="articles", verbose_name="journal"
    )
    edition = models.ForeignKey(
        Edition,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="articles",
        verbose_name="issue",
    )
    section = models.ForeignKey(
        Section, null=True, blank=True, on_delete=models.SET_NULL, related_name="articles"
    )
    article_type = models.ForeignKey(
        ArticleType, null=True, blank=True, on_delete=models.SET_NULL, related_name="articles"
    )
    # submission = OneToOneField("submissions.Submission", ...)  # added with the workflow (phase 1)
    source = models.CharField(max_length=20, choices=Source.choices)

    title = models.CharField(max_length=500)
    slug = models.SlugField(max_length=120)
    abstract = models.TextField(blank=True)
    keywords = models.ManyToManyField(Keyword, blank=True, related_name="articles")
    language = models.CharField(max_length=10, default="en")

    doi = models.CharField(max_length=120, null=True, blank=True, unique=True)
    nepjol_url = models.URLField(blank=True)
    nepjol_pdf_url = models.URLField(blank=True)
    oai_identifier = models.CharField(max_length=120, null=True, blank=True, unique=True)
    legacy_url = models.URLField(blank=True, help_text="Old address, e.g. on the college website")
    pdf = models.FileField(upload_to="articles/", blank=True, help_text="Locally hosted PDF")

    first_page = models.PositiveIntegerField(null=True, blank=True)
    last_page = models.PositiveIntegerField(null=True, blank=True)
    order = models.PositiveIntegerField(default=0, help_text="Position in the table of contents")
    published_at = models.DateField(null=True, blank=True)
    received_at = models.DateField(null=True, blank=True)
    revised_at = models.DateField(null=True, blank=True)
    accepted_at = models.DateField(null=True, blank=True)
    license = models.CharField(max_length=20, choices=Venue.License.choices, blank=True)
    rights = models.CharField(max_length=255, blank=True)
    references = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PUBLISHED)
    version = models.PositiveIntegerField(default=1)
    is_public = models.BooleanField(default=True)

    view_count = models.PositiveIntegerField(default=0)
    download_count = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["edition", "order", "first_page", "title"]
        constraints = [
            models.UniqueConstraint(fields=["venue", "slug"], name="article_slug_unique"),
        ]
        indexes = [models.Index(fields=["venue", "is_public", "published_at"])]

    def __str__(self) -> str:
        return self.title

    @property
    def pages(self) -> str:
        if self.first_page and self.last_page:
            return f"{self.first_page}–{self.last_page}"
        return str(self.first_page or "")

    @property
    def doi_url(self) -> str:
        return f"https://doi.org/{self.doi}" if self.doi else ""

    @property
    def pdf_url(self) -> str:
        """Public PDF link: NepJOL is the official copy when it exists."""
        if self.nepjol_pdf_url:
            return self.nepjol_pdf_url
        if self.pdf:
            return f"/api/v1/journals/{self.venue.slug}/articles/{self.slug}/pdf"
        return ""

    def ensure_slug(self):
        if self.slug:
            return
        base = slugify(self.title)[:100].strip("-") or "article"
        slug, n = base, 2
        while Article.objects.filter(venue=self.venue, slug=slug).exclude(pk=self.pk).exists():
            slug, n = f"{base}-{n}", n + 1
        self.slug = slug

    def save(self, *args, **kwargs):
        self.ensure_slug()
        super().save(*args, **kwargs)


class ArticleAuthor(models.Model):
    """Author list snapshotted at publication (independent of user profiles)."""

    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="authors")
    order = models.PositiveIntegerField(default=0)
    given_name = models.CharField(max_length=150, blank=True)
    family_name = models.CharField(max_length=150, blank=True)
    affiliation = models.CharField(max_length=255, blank=True)
    country = models.CharField(max_length=2, blank=True)
    email = models.EmailField(blank=True, help_text="Not shown publicly")
    orcid_id = models.CharField(max_length=19, blank=True)
    is_corresponding = models.BooleanField(default=False)

    class Meta:
        ordering = ["order"]

    def __str__(self) -> str:
        return self.full_name

    @property
    def full_name(self) -> str:
        return " ".join(p for p in [self.given_name, self.family_name] if p)


class HarvestRun(models.Model):
    """One sync with a journal's OAI-PMH feed (NepJOL)."""

    class Status(models.TextChoices):
        RUNNING = "running", "Running"
        SUCCESS = "success", "Success"
        PARTIAL = "partial", "Partial"
        FAILED = "failed", "Failed"

    venue = models.ForeignKey(
        Venue, on_delete=models.CASCADE, related_name="harvest_runs", verbose_name="journal"
    )
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    from_date = models.DateField(null=True, blank=True, help_text="Incremental harvest start")
    records_seen = models.PositiveIntegerField(default=0)
    created = models.PositiveIntegerField(default=0)
    updated = models.PositiveIntegerField(default=0)
    deleted = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.RUNNING)
    log = models.TextField(blank=True)

    class Meta:
        ordering = ["-started_at"]
        verbose_name = "NepJOL sync run"

    def __str__(self) -> str:
        return f"{self.venue} harvest {self.started_at:%Y-%m-%d %H:%M} ({self.status})"
