from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone as dj_timezone

from apps.core.models import Keyword


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email, password, **extra):
        if not email:
            raise ValueError("Email is required")
        email = self.normalize_email(email).lower()
        user = self.model(email=email, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True)
        return self._create_user(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    """A person using the platform. Email is the login."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        INVITED = "invited", "Invited (not yet activated)"
        DEACTIVATED = "deactivated", "Deactivated"
        ANONYMIZED = "anonymized", "Anonymized"

    email = models.EmailField(unique=True)
    given_name = models.CharField(max_length=150)
    family_name = models.CharField(max_length=150, blank=True)
    title = models.CharField(max_length=40, blank=True, help_text="Dr., Prof., …")
    affiliation = models.CharField(max_length=255, blank=True)
    department = models.CharField(max_length=255, blank=True)
    country = models.CharField(max_length=2, blank=True, help_text="ISO 3166-1 alpha-2")
    phone = models.CharField(
        max_length=20, blank=True, help_text="International form, e.g. +9779812345678"
    )
    orcid_id = models.CharField(max_length=19, unique=True, null=True, blank=True)
    bio = models.TextField(blank=True)
    photo = models.ImageField(upload_to="profiles/", blank=True)
    expertise = models.ManyToManyField(Keyword, blank=True, related_name="experts")
    timezone = models.CharField(max_length=64, default="Asia/Kathmandu")
    language = models.CharField(max_length=10, default="en")
    is_reviewer_available = models.BooleanField(default=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    email_bounced_at = models.DateTimeField(null=True, blank=True)
    merged_into = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    is_staff = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    date_joined = models.DateTimeField(default=dj_timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = ["given_name"]

    class Meta:
        ordering = ["family_name", "given_name"]

    def __str__(self) -> str:
        return f"{self.full_name} <{self.email}>"

    @property
    def full_name(self) -> str:
        return " ".join(p for p in [self.given_name, self.family_name] if p)

    # What every account must have before using the platform (set at signup, or on the
    # "Set up your profile" page after signing in with Google or ORCID).
    PROFILE_REQUIRED = ("given_name", "affiliation", "country", "phone")

    @property
    def profile_complete(self) -> bool:
        return all(getattr(self, f) for f in self.PROFILE_REQUIRED)

    def get_full_name(self) -> str:
        return self.full_name

    def get_short_name(self) -> str:
        return self.given_name
