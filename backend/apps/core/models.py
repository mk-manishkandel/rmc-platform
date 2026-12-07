from django.db import models
from django.db.models.functions import Lower
from django.utils.text import slugify


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class Keyword(models.Model):
    """A subject keyword, shared by user expertise and article keywords."""

    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(Lower("name"), name="keyword_name_ci_unique"),
        ]

    def __str__(self) -> str:
        return self.name

    @classmethod
    def get_or_create_clean(cls, raw: str) -> "Keyword | None":
        name = " ".join(raw.split()).strip(" ;,.")
        if not name:
            return None
        existing = cls.objects.filter(name__iexact=name).first()
        if existing:
            return existing
        base = slugify(name)[:130] or "keyword"
        slug, n = base, 2
        while cls.objects.filter(slug=slug).exists():
            slug, n = f"{base}-{n}", n + 1
        return cls.objects.create(name=name, slug=slug)


class ContactMessage(TimeStampedModel):
    """A message sent through the public contact form."""

    class Topic(models.TextChoices):
        SUBMISSION = "submission", "A paper I submitted"
        SUBMITTING = "submitting", "Submitting a paper"
        ACCOUNT = "account", "My account or personal data"
        CONFERENCE = "conference", "Conferences and events"
        REVIEWING = "reviewing", "Reviewing or collaboration"
        OTHER = "other", "Something else"

    class Status(models.TextChoices):
        NEW = "new", "New"
        ANSWERED = "answered", "Answered"
        CLOSED = "closed", "Closed (no reply needed)"

    name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=30, blank=True)
    topic = models.CharField(max_length=20, choices=Topic.choices, default=Topic.OTHER)
    subject = models.CharField(max_length=200)
    message = models.TextField()
    user = models.ForeignKey(
        "accounts.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.NEW)
    notes = models.TextField(blank=True, help_text="Internal notes; never shown to the sender.")

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "contact message"

    def __str__(self) -> str:
        return f"{self.subject} ({self.name})"
