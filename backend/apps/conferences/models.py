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

from .svgfiles import validate_svg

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
    end_date = models.DateField(
        null=True, blank=True, help_text="Last day, for a conference of more than one day."
    )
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

    # Registration (participants register, submit an abstract and pay online).
    registration_open = models.BooleanField(
        default=False,
        help_text="Show the Register button and accept new registrations.",
    )
    registration_note = models.TextField(
        blank=True, help_text="Shown at the top of the registration form, e.g. key dates."
    )
    abstract_deadline = models.DateField(
        null=True, blank=True, help_text="Last day for abstracts. Leave empty for no deadline."
    )
    abstract_words = models.PositiveSmallIntegerField("Abstract word limit", default=300)
    full_paper = models.BooleanField(
        "Collect full papers",
        default=False,
        help_text="Let accepted authors upload their full paper (optional for them).",
    )
    badge_front = models.FileField(
        "Badge front (SVG)",
        upload_to="badge-templates/",
        blank=True,
        validators=[FileExtensionValidator(["svg"]), validate_svg],
        help_text="A6 design (105 × 148 mm) with placeholders. Empty: the built-in design.",
    )
    badge_back = models.FileField(
        "Badge back (SVG)",
        upload_to="badge-templates/",
        blank=True,
        validators=[FileExtensionValidator(["svg"]), validate_svg],
        help_text="The details panel, folded behind the front (A6, upright). Empty: built-in.",
    )
    notify_email = models.EmailField(
        "Notify email",
        blank=True,
        help_text="New abstracts and payments are emailed here. Empty: the RMC address.",
    )

    class Meta:
        ordering = ["-start_date"]

    def __str__(self) -> str:
        return self.short

    def get_absolute_url(self) -> str:
        return f"{settings.SITE_URL}/conferences/{self.slug}"

    @property
    def last_day(self):
        return max(self.end_date or self.start_date, self.start_date)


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

    def programme_rows(self, confirmed_only: bool = True) -> list[list[str]]:
        """Papers linked from registrations (in order), then the typed lines."""
        regs = self.registered_papers.order_by("session_order", "paper_id", "pk")
        if confirmed_only:
            regs = regs.filter(status="confirmed")
        return [r.programme_row() for r in regs] + self.paper_rows()

    def paper_rows(self) -> list[list[str]]:
        """[authors, title, id, presenter, country] for each typed paper line.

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


# ---------------------------------------------------------------------------
# Registration: fee categories, payment methods and participants' registrations.


class PaymentMethod(TimeStampedModel):
    """A way to pay (e.g. a Fonepay QR). Reused across conferences and fee categories."""

    name = models.CharField(max_length=120, help_text="e.g. Fonepay QR (Nabil Bank)")
    qr = models.ImageField(
        "QR code",
        upload_to="conferences/",
        blank=True,
        validators=[FileExtensionValidator(IMAGE_EXTS), validate_image],
    )
    account_details = models.TextField(
        blank=True,
        help_text="One per line, e.g. Account name: Boston International College",
    )
    instructions = models.TextField(
        blank=True, help_text="Shown with the QR, e.g. write your reference in the remarks."
    )
    is_active = models.BooleanField("Active", default=True)
    staff_only = models.BooleanField(
        "Admin only",
        default=False,
        help_text="Only the committee can record this in the admin (e.g. Pay on desk). "
        "Participants never see it.",
    )

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name + (" (admin only)" if self.staff_only else "")


class FeeCategory(Ordered):
    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="fees")
    name = models.CharField(max_length=120, help_text="e.g. Nepali faculty presenter")
    description = models.CharField(max_length=250, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    currency = models.CharField(max_length=10, default="NPR")
    presents_paper = models.BooleanField(
        "Presenter",
        default=True,
        help_text="Submits an abstract for review. Untick for attendees, who pay straight away.",
    )
    payment_methods = models.ManyToManyField(PaymentMethod, blank=True, related_name="fees")
    is_active = models.BooleanField("Open", default=True)

    class Meta(Ordered.Meta):
        verbose_name = "fee category"
        verbose_name_plural = "registration fees"

    def __str__(self) -> str:
        return f"{self.name} ({self.price})"

    @property
    def price(self) -> str:
        n = int(self.amount) if self.amount == int(self.amount) else self.amount
        return f"{self.currency} {n:,}" if self.amount else "Free"


def private_upload(instance, filename: str) -> str:
    """Receipts and papers are private: a random name in a folder that is never served."""
    import uuid

    ext = Path(filename).suffix.lower()[:8]
    return f"registrations/{uuid.uuid4().hex}{ext}"


class Registration(TimeStampedModel):
    class Status(models.TextChoices):
        REVIEW = "review", "Abstract under review"
        REVISION = "revision", "Changes requested"
        REJECTED = "rejected", "Abstract not accepted"
        PAYMENT_DUE = "payment_due", "Awaiting payment"
        PAYMENT_REVIEW = "payment_review", "Payment being verified"
        CONFIRMED = "confirmed", "Confirmed"
        WITHDRAWN = "withdrawn", "Withdrawn"

    class Mode(models.TextChoices):
        IN_PERSON = "in_person", "In person"
        ONLINE = "online", "Online"

    conference = models.ForeignKey(
        Conference, on_delete=models.PROTECT, related_name="registrations"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="conference_registrations"
    )
    category = models.ForeignKey(FeeCategory, on_delete=models.PROTECT, related_name="+")
    reference = models.CharField(max_length=30, unique=True, null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, db_index=True)

    # Participant
    phone = models.CharField(max_length=40)
    affiliation = models.CharField(max_length=255)
    designation = models.CharField(max_length=150, blank=True)
    country = models.CharField(max_length=2, help_text="ISO code")
    mode = models.CharField(max_length=12, choices=Mode.choices, default=Mode.IN_PERSON)

    # Paper (presenters)
    paper_id = models.CharField(
        "Paper ID", max_length=20, blank=True, help_text="ID in the programme, e.g. IA-01"
    )
    track = models.CharField(max_length=200, blank=True)
    session = models.ForeignKey(
        "Session",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="registered_papers",
        help_text="Where the paper is presented. Shown in the programme once confirmed.",
    )
    session_order = models.PositiveSmallIntegerField("Order in session", default=0)
    title = models.CharField(max_length=500, blank=True)
    presenter = models.CharField(max_length=200, blank=True)
    authors = models.CharField(max_length=500, blank=True, help_text="All authors, e.g. A, B and C")
    author_list = models.JSONField(
        default=list,
        blank=True,
        help_text="Each author: name, affiliation, email, phone, presenter (true for one), "
        "attending (the presenter always attends).",
    )
    keywords = models.CharField(max_length=300, blank=True)
    abstract = models.TextField(blank=True)
    full_paper = models.FileField(upload_to=private_upload, blank=True, max_length=255)
    full_paper_name = models.CharField(max_length=255, blank=True)

    # Payment: the fee is per person, for each attending author of a paper.
    fee_each = models.DecimalField("Fee per person", max_digits=10, decimal_places=2, default=0)
    attendees = models.PositiveSmallIntegerField(
        default=1, help_text="People attending on this registration (the fee is for each)."
    )
    amount = models.DecimalField(
        "Total", max_digits=10, decimal_places=2, default=0, help_text="Fee per person × attendees."
    )
    currency = models.CharField(max_length=10, default="NPR")
    payment_method = models.ForeignKey(
        PaymentMethod, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    transaction_id = models.CharField("Transaction ID", max_length=100, blank=True)
    receipt = models.FileField(upload_to=private_upload, blank=True, max_length=255)
    receipt_name = models.CharField(max_length=255, blank=True)
    paid_at = models.DateTimeField("Receipt sent", null=True, blank=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)

    # Committee
    note = models.TextField(
        "Message to participant",
        blank=True,
        help_text="Shown on their dashboard and sent by email when you change the status.",
    )
    internal_notes = models.TextField(blank=True, help_text="Only staff see this.")

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            # One active registration each; withdrawn ones stay on record but don't count.
            models.UniqueConstraint(
                fields=["conference", "user"],
                condition=~models.Q(status="withdrawn"),
                name="one_active_registration_each",
            )
        ]

    def __str__(self) -> str:
        return self.reference or f"Registration {self.pk}"

    @property
    def price(self) -> str:
        return self.money(self.amount) if self.amount else "Free"

    @property
    def presents(self) -> bool:
        return self.category.presents_paper

    def money(self, value) -> str:
        n = int(value) if value == int(value) else value
        return f"{self.currency} {n:,}"

    @property
    def price_detail(self) -> str:
        """e.g. "NPR 4,000 (2 people × NPR 2,000)"."""
        if self.attendees > 1 and self.fee_each:
            return f"{self.price} ({self.attendees} people × {self.money(self.fee_each)})"
        return self.price

    @property
    def attending_authors(self) -> list[dict]:
        return [a for a in self.author_list if a.get("presenter") or a.get("attending")]

    def recalculate(self) -> None:
        """Count the attendees and work out the total from the fee per person."""
        self.attendees = max(1, len(self.attending_authors)) if self.presents else 1
        self.amount = self.fee_each * self.attendees

    def has_other_active(self) -> bool:
        """Whether the same person has another registration (not withdrawn) for the conference."""
        return (
            Registration.objects.filter(conference_id=self.conference_id, user_id=self.user_id)
            .exclude(status=self.Status.WITHDRAWN)
            .exclude(pk=self.pk)
            .exists()
        )

    def set_authors(self, people: list[dict]) -> None:
        """Store the authors and keep the presenter, author line and total in step."""
        for p in people:
            p["attending"] = bool(p.get("presenter") or p.get("attending"))
        self.author_list = people
        names = [p["name"] for p in people]
        self.presenter = next((p["name"] for p in people if p.get("presenter")), "")
        self.authors = (
            (", ".join(names[:-1]) + " and " + names[-1]) if len(names) > 1 else "".join(names)
        )
        if self.category_id:
            self.recalculate()

    def session_text(self) -> str:
        """e.g. "Session I-A: Finance · Day 1 · 14:30–17:00 · Hall 2"."""
        s = self.session
        if not s:
            return ""
        bits = [f"Session {s.number}: {s.title}", s.when, s.room, "Online" if s.online else ""]
        return " · ".join(b for b in bits if b)

    def programme_row(self) -> list[str]:
        """The paper as a programme row: [authors, title, id, presenter, country]."""
        from apps.core.countries import COUNTRIES

        return [
            self.authors,
            self.title,
            self.paper_id,
            self.presenter,
            COUNTRIES.get(self.country, ""),
        ]

    def session_line(self) -> str:
        """The line to paste into a session's papers: ID | Presenter | Authors | Country | Title."""
        from apps.core.countries import COUNTRIES

        authors = "" if self.authors.strip() == self.presenter.strip() else self.authors
        country = COUNTRIES.get(self.country, "")
        return " | ".join([self.paper_id, self.presenter, authors, country, self.title])


# ---------------------------------------------------------------------------
# People at the conference (badges and certificates).


class BadgeRole(models.Model):
    """A role printed on badges, e.g. Keynote Speaker, with its colour band."""

    key = models.SlugField(
        unique=True, help_text="Used when the list is filled in automatically; don't change."
    )
    name = models.CharField(max_length=60, help_text="Printed on the badge, e.g. Keynote Speaker")
    colour = models.CharField(max_length=7, default="#475569", help_text="e.g. #7c3aed")
    order = models.PositiveSmallIntegerField(
        default=0,
        help_text="Someone with several roles gets the one with the lowest number.",
    )

    class Meta:
        ordering = ["order", "name"]
        verbose_name = "badge role"

    def __str__(self) -> str:
        return self.name

    def clean(self):
        import re

        if not re.fullmatch(r"#[0-9a-fA-F]{6}", self.colour or ""):
            raise ValidationError({"colour": "Use a colour like #7c3aed."})


TITLES = r"(prof|professor|dr|mr|mrs|ms|miss|assoc|asst|associate|assistant|hon|er|ca|sir)\.?"


def split_title(name: str) -> tuple[str, str]:
    """("Prof. Dr.", "Hari Joshi") from "Prof. Dr. Hari Joshi"."""
    import re

    words = (name or "").split()
    n = 0
    while n < len(words) - 1 and re.fullmatch(TITLES, re.sub(r"[^\w.]", "", words[n].lower())):
        n += 1
    return " ".join(words[:n]), " ".join(words[n:])


def person_key(name: str) -> str:
    """Name without titles or punctuation, to spot the same person in several roles."""
    import re

    words = re.sub(r"[^\w\s]", " ", (name or "").lower()).split()
    while words and re.fullmatch(TITLES, words[0]):
        words.pop(0)
    return " ".join(words)


class ConferencePerson(TimeStampedModel):
    """Someone who gets a badge (and later a certificate)."""

    conference = models.ForeignKey(Conference, on_delete=models.CASCADE, related_name="people")
    role = models.ForeignKey(BadgeRole, on_delete=models.PROTECT, related_name="+")
    name = models.CharField(max_length=200)
    designation = models.CharField(
        max_length=250, blank=True, help_text="e.g. Vice Chancellor, or Conference Convenor"
    )
    affiliation = models.CharField(max_length=255, blank=True)
    country = models.CharField(max_length=100, blank=True)
    email = models.EmailField(blank=True)
    paper_id = models.CharField(max_length=20, blank=True)
    paper_title = models.CharField(max_length=500, blank=True)
    registration = models.ForeignKey(
        "Registration", on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    key = models.CharField(max_length=200, editable=False)
    sources = models.JSONField(default=list, blank=True, editable=False)
    is_manual = models.BooleanField(
        "Added by hand", default=False, help_text="Never changed by Update people list."
    )
    keep_edits = models.BooleanField(
        default=False,
        help_text="Tick after correcting details so Update people list leaves them alone.",
    )
    badge_printed_at = models.DateTimeField("Badge printed", null=True, blank=True)

    class Meta:
        ordering = ["role__order", "name"]
        verbose_name = "conference person"
        verbose_name_plural = "people and badges"
        constraints = [
            models.UniqueConstraint(fields=["conference", "key"], name="one_person_each")
        ]

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        if self.is_manual or not self.key:
            self.key = person_key(self.name) or self.name.lower()
        super().save(*args, **kwargs)

    @property
    def code(self) -> str:
        """Printed on the badge and in its QR code: the registration reference, if any."""
        if self.registration_id and self.registration and self.registration.reference:
            return self.registration.reference
        return f"{self.conference.slug.upper()}-P{self.pk or 0:03d}"
