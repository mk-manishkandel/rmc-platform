from rest_framework import serializers

from .models import User


class MeSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    roles = serializers.SerializerMethodField()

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
            "orcid_id",
            "bio",
            "timezone",
            "language",
            "is_reviewer_available",
            "is_staff",
            "roles",
        ]
        read_only_fields = ["id", "email", "orcid_id", "is_staff", "roles"]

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
