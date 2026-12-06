from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.core.countries import COUNTRIES

from .models import User
from .phone import normalize_phone


class MeSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    roles = serializers.SerializerMethodField()
    profile_complete = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "given_name",
            "family_name",
            "full_name",
            "title",
            "affiliation",
            "department",
            "country",
            "phone",
            "orcid_id",
            "bio",
            "timezone",
            "language",
            "is_reviewer_available",
            "is_staff",
            "roles",
            "profile_complete",
        ]
        read_only_fields = ["id", "email", "orcid_id", "is_staff", "roles", "profile_complete"]
        # Required parts of the profile cannot be cleared once set (see User.PROFILE_REQUIRED).
        extra_kwargs = {
            f: {"allow_blank": False} for f in ("given_name", "affiliation", "country", "phone")
        }

    def get_profile_complete(self, user) -> bool:
        return user.profile_complete

    def validate_affiliation(self, value: str) -> str:
        return value.strip()

    def validate_phone(self, value: str) -> str:
        try:
            return normalize_phone(value)
        except DjangoValidationError as e:
            raise serializers.ValidationError(e.messages[0]) from e

    def validate_country(self, value: str) -> str:
        value = value.upper()
        if value not in COUNTRIES:
            raise serializers.ValidationError("Choose a country from the list.")
        return value

    def get_roles(self, user) -> list[dict]:
        return [
            {
                "role": ra.role,
                "venue": ra.venue.slug,
                "edition": ra.edition.slug if ra.edition_id else None,
            }
            for ra in user.role_assignments.filter(is_active=True).select_related(
                "venue", "edition"
            )
        ]
