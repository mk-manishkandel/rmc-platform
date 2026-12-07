"""BIC research conferences: the public archive and future editions.

A conference is entered in the admin and shown at /conferences/<slug> once it
is published. Long lists that would be tedious as separate rows (topics,
objectives, a session's papers, a panel's members) are typed one per line.
"""

from io import BytesIO
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.validators import FileExtensionValidator
from django.db import models
from PIL import Image, ImageOps

from apps.core.models import TimeStampedModel

IMAGE_EXTS = ["jpg", "jpeg", "png", "webp"]
MAX_UPLOAD = 15 * 1024 * 1024


def validate_image(upload) -> None:
    # Only new uploads: files already stored were checked when they were uploaded.
    if getattr(upload, "_committed", False):
        return
    if upload.size > MAX_UPLOAD:
        raise ValidationError("The image must be smaller than 15 MB.")


def shrink_to_webp(field, max_px: int) -> None:
    """Resize a fresh upload to at most max_px on its long side and store it as WebP."""
    if not field or getattr(field, "_committed", True):
        return
    field.open()
    img = ImageOps.exif_transpose(Image.open(field))
    img = img.convert("RGBA" if img.mode in ("RGBA", "LA", "P") else "RGB")
    img.thumbnail((max_px, max_px), Image.Resampling.LANCZOS)
    out = BytesIO()
    img.save(out, "WEBP", quality=82, method=6)
    name = Path(field.name).stem[:80] + ".webp"
    field.save(name, ContentFile(out.getvalue()), save=False)


def lines(text: str) -> list[str]:
    return [line.strip() for line in (text or "").splitlines() if line.strip()]


def split_row(line: str) -> list[str]:
    return [part.strip() for part in line.split("|")]


class Conference(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft (hidden)"
        PUBLISHED = "published", "Published"

    status = models.CharField(max_length=12, choices=Status.choices, default=Status.DRAFT)
    slug = models.SlugField(
        unique=True, help_text="Web address, e.g. bicic-2027 for /conferences/bicic-2027"
    )
    edition = models.CharField(max_length=200, help_text="e.g. 3rd BIC International Conference")
    name = models.CharField(max_length=300, help_text="The conference title")
    short = models.CharField("Short name", max_length=60, help_text="e.g. BICIC 2027")
    start_date = models.DateField(help_text="First day. Orders the list; the newest comes first.")
    dates = models.CharField(
        "Dates as shown",
        max_length=150,
        help_text="e.g. 27–28 November 2026 (Mangsir 11–12, 2083 B.S.)",
    )
    venue = models.CharField(max_length=200)
    theme = models.CharField(max_length=300)
    summary = models.TextField(help_text="Leave a blank line between paragraphs.")
    topics = models.TextField(blank=True, help_text="One per line.")
    objectives = models.TextField(blank=True, help_text="One per line.")
    support = models.CharField(
        "Organised by / support", max_length=300, blank=True, help_text="One line under the dates."
    )
    plenary_title = models.CharField(
        "Speakers heading",
        max_length=100,
        default="Keynote speakers",
        help_text='e.g. "Keynote speakers" or "Plenary speakers"',
    )
    team = models.TextField("Production team", blank=True)
    source = models.URLField(
        blank=True, help_text="Page on the college website this information comes from."
    )

    class Meta:
        ordering = ["-start_date"]

    def __str__(self) -> str:
        return self.short

    def get_absolute_url(self) -> str:
        return f"{settings.SITE_URL}/conferences/{self.slug}"


class Ordered(models.Model):
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        abstract = True
        ordering = ["order", "id"]

    def save(self, *args, **kwargs):
        # A row added in the admin has no position yet: put it after the others.
        if self._state.adding and not self.order and self.conference_id:
            last = (
                type(self)
                .objects.filter(conference_id=self.conference_id)
                .aggregate(m=models.Max("order"))["m"]
            )
            if last is not None:
                self.order = last + 1
        super().save(*args, **kwargs)


class Stat(Ordered):
    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="stats")
    value = models.CharField(max_length=20, help_text="e.g. 106")
    label = models.CharField(max_length=60, help_text="e.g. Research papers")

    class Meta(Ordered.Meta):
        verbose_name = "headline number"

    def __str__(self) -> str:
        return f"{self.value} {self.label}"


class PersonBase(Ordered):
    name = models.CharField(max_length=150)
    role = models.CharField(max_length=150, blank=True)
    affiliation = models.CharField(max_length=250, blank=True)
    photo = models.ImageField(
        upload_to="conferences/",
        blank=True,
        validators=[FileExtensionValidator(IMAGE_EXTS), validate_image],
        help_text="Optional portrait; resized automatically.",
    )

    class Meta(Ordered.Meta):
        abstract = True

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        shrink_to_webp(self.photo, 480)
        super().save(*args, **kwargs)


class Guest(PersonBase):
    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="guests")

    class Meta(PersonBase.Meta):
        verbose_name = "guest of honour"
        verbose_name_plural = "guests of honour"


class Speaker(PersonBase):
    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="speakers")

    class Meta(PersonBase.Meta):
        verbose_name = "keynote speaker"


class CommitteeMember(PersonBase):
    conference = models.ForeignKey(
        Conference, on_delete=models.CASCADE, related_name="committee_members"
    )
    committee = models.CharField(
        max_length=100, help_text="e.g. Organising committee. Rows with the same name are grouped."
    )

    class Meta(PersonBase.Meta):
        ordering = ["order", "id"]


class ProgramItem(Ordered):
    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="program")
    day = models.CharField(max_length=80, help_text="e.g. Day 1 · Friday, 27 November")
    time = models.CharField(max_length=40, help_text="e.g. 09:30–10:00")
    item = models.CharField(max_length=250)
    who = models.CharField(max_length=250, blank=True)

    class Meta(Ordered.Meta):
        verbose_name = "programme item"

    def __str__(self) -> str:
        return f"{self.time} {self.item}"


class Session(Ordered):
    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="sessions")
    number = models.CharField(max_length=20, help_text="e.g. I-A")
    title = models.CharField(max_length=300)
    when = models.CharField(max_length=80, help_text="e.g. Day 1 · 14:30–17:00. Groups sessions.")
    room = models.CharField(max_length=150, blank=True)
    chair = models.CharField(max_length=150, blank=True)
    moderator = models.CharField(max_length=150, blank=True)
    online = models.BooleanField(default=False)
    papers = models.TextField(
        blank=True,
        help_text="One row per paper. Only the title is required.",
    )

    def __str__(self) -> str:
        return f"{self.number} {self.title}"

    def paper_rows(self) -> list[list[str]]:
        """[authors, title, id, presenter, country] for each paper line.

        Lines are "ID | Presenter | Authors | Country | Title"; older lines
        without some of the columns are still read.
        """
        rows = []
        for line in lines(self.papers):
            parts = split_row(line)
            country = ""
            if len(parts) >= 5:
                pid, presenter, authors, country = parts[:4]
                title = " | ".join(parts[4:])
            elif len(parts) == 4:  # before the Country column
                pid, presenter, authors, title = parts
            elif len(parts) == 3:  # ID | Authors | Title
                pid, presenter, authors, title = parts[0], "", parts[1], parts[2]
            elif len(parts) == 2:
                pid, presenter, authors, title = "", "", parts[0], parts[1]
            else:
                pid, presenter, authors, title = "", "", "", parts[0]
            rows.append([authors, title, pid, presenter, country])
        return rows


class Panel(Ordered):
    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="panels")
    title = models.CharField(max_length=300)
    when = models.CharField(max_length=80, blank=True)
    text = models.TextField("Description", blank=True)
    moderator = models.CharField(max_length=150, blank=True)
    members = models.TextField("Panellists", blank=True, help_text="One row per panellist.")

    def __str__(self) -> str:
        return self.title

    def member_rows(self) -> list[dict]:
        out = []
        for line in lines(self.members):
            name, *rest = split_row(line)
            person = {"name": name}
            if rest and rest[0]:
                person["affiliation"] = " | ".join(rest)
            out.append(person)
        return out


class Photo(Ordered):
    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="photos")
    image = models.ImageField(
        upload_to="conferences/",
        validators=[FileExtensionValidator(IMAGE_EXTS), validate_image],
        help_text="Resized automatically to 1600 px.",
    )
    caption = models.CharField(max_length=200, blank=True)

    def __str__(self) -> str:
        return self.caption or self.image.name

    def save(self, *args, **kwargs):
        shrink_to_webp(self.image, 1600)
        super().save(*args, **kwargs)


class Document(Ordered):
    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="documents")
    label = models.CharField(max_length=120, help_text="e.g. Conference proceedings")
    note = models.CharField(max_length=250, blank=True)
    file = models.FileField(
        upload_to="conferences/",
        blank=True,
        validators=[FileExtensionValidator(["pdf"])],
        help_text="Upload a PDF, or give a link below.",
    )
    url = models.URLField("Link", blank=True)

    def __str__(self) -> str:
        return self.label

    def clean(self):
        if not self.file and not self.url:
            raise ValidationError("Upload a PDF or give a link.")

    @property
    def href(self) -> str:
        if self.file:
            return f"/api/media/conferences/{Path(self.file.name).name}"
        return self.url
