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
