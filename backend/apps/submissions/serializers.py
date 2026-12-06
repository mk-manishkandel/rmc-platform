from django.utils import timezone
from rest_framework import serializers

from apps.core.countries import COUNTRIES
from apps.core.models import Keyword
from apps.venues.models import ArticleType, Edition, Venue

from . import services
from .models import Submission, SubmissionAuthor, SubmissionEvent, SubmissionFile


class AuthorSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = SubmissionAuthor
        fields = [
            "id",
            "given_name",
            "family_name",
            "full_name",
            "email",
            "affiliation",
            "country",
            "orcid_id",
            "is_corresponding",
        ]
        read_only_fields = ["id"]
        extra_kwargs = {"country": {"required": True, "allow_blank": False}}

    def validate_country(self, value: str) -> str:
        code = value.strip().upper()
        if code not in COUNTRIES:
            raise serializers.ValidationError("Choose a country from the list.")
        return code


class FileSerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = SubmissionFile
        fields = [
            "id",
            "kind",
            "kind_label",
            "round",
            "original_name",
            "size_bytes",
            "mime_type",
            "created_at",
            "download_url",
        ]

    def get_download_url(self, f) -> str:
        return f"/api/v1/submissions/{f.submission_id}/files/{f.pk}/download"


class EventSerializer(serializers.ModelSerializer):
    to_status_label = serializers.SerializerMethodField()
    from_author = serializers.SerializerMethodField()

    class Meta:
        model = SubmissionEvent
        fields = [
            "event",
            "from_status",
            "to_status",
            "to_status_label",
            "message",
            "from_author",
            "created_at",
        ]

    def get_from_author(self, e) -> bool:
        return e.actor_id is not None and e.actor_id == e.submission.submitter_id

    def get_to_status_label(self, e) -> str:
        return Submission.Status(e.to_status).label if e.to_status else ""


class SubmissionListSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    journal = serializers.SerializerMethodField()
    call = serializers.SerializerMethodField()

    class Meta:
        model = Submission
        fields = [
            "id",
            "reference_code",
            "title",
            "status",
            "status_label",
            "journal",
            "call",
            "submitted_at",
            "updated_at",
            "created_at",
        ]

    def get_journal(self, s) -> dict:
        return {"slug": s.venue.slug, "name": s.venue.name, "short_name": s.venue.short_name}

    def get_call(self, s) -> dict | None:
        return {"slug": s.edition.slug, "title": s.edition.title} if s.edition_id else None


class SubmissionSerializer(SubmissionListSerializer):
    journal_slug = serializers.SlugRelatedField(
        source="venue",
        slug_field="slug",
        queryset=Venue.objects.filter(is_active=True),
        write_only=True,
    )
    call_slug = serializers.CharField(
        write_only=True, required=False, allow_blank=True, allow_null=True
    )
    article_type = serializers.PrimaryKeyRelatedField(
        queryset=ArticleType.objects.filter(is_active=True), required=False, allow_null=True
    )
    article_type_name = serializers.CharField(
        source="article_type.name", read_only=True, default=""
    )
    keywords = serializers.ListField(
        child=serializers.CharField(max_length=120), required=False, max_length=10, write_only=True
    )
    license_agreed = serializers.BooleanField(required=False, write_only=True)
    license_agreed_at = serializers.DateTimeField(read_only=True)
    authors = AuthorSerializer(many=True, read_only=True)
    files = serializers.SerializerMethodField()
    events = serializers.SerializerMethodField()
    is_author_editable = serializers.BooleanField(read_only=True)
    can_withdraw = serializers.SerializerMethodField()
    can_message = serializers.SerializerMethodField()
    required_files = serializers.SerializerMethodField()
    review_mode = serializers.CharField(read_only=True)
    upload_round = serializers.SerializerMethodField()

    class Meta(SubmissionListSerializer.Meta):
        fields = SubmissionListSerializer.Meta.fields + [
            "journal_slug",
            "call_slug",
            "article_type",
            "article_type_name",
            "abstract",
            "keywords",
            "language",
            "references",
            "cover_letter",
            "funding_statement",
            "conflict_of_interest",
            "ethics_statement",
            "data_availability",
            "declared_original",
            "declared_authors_agree",
            "license_agreed",
            "license_agreed_at",
            "current_round",
            "revised_at",
            "accepted_at",
            "authors",
            "files",
            "events",
            "is_author_editable",
            "can_withdraw",
            "can_message",
            "required_files",
            "review_mode",
            "upload_round",
        ]
        read_only_fields = ["reference_code", "status", "submitted_at", "current_round"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["keywords"] = list(instance.keywords.values_list("name", flat=True))
        return data

    def get_files(self, s) -> list[dict]:
        return FileSerializer(s.files.filter(visible_to_authors=True), many=True).data

    def get_events(self, s) -> list[dict]:
        qs = s.events.filter(visibility=SubmissionEvent.Visibility.AUTHORS).select_related(
            "submission"
        )
        return EventSerializer(qs, many=True).data

    def get_can_message(self, s) -> bool:
        return s.status in services.AUTHOR_CAN_MESSAGE

    def get_can_withdraw(self, s) -> bool:
        return s.status in services.AUTHOR_CAN_WITHDRAW

    def get_required_files(self, s) -> list[str]:
        if s.status == Submission.Status.REVISION_REQUESTED:
            return [SubmissionFile.Kind.ANONYMIZED, SubmissionFile.Kind.RESPONSE]
        return services.required_file_kinds(s)

    def get_upload_round(self, s) -> int:
        return upload_round(s)

    def validate(self, attrs):
        venue = attrs.get("venue") or getattr(self.instance, "venue", None)
        if self.instance and "venue" in attrs and attrs["venue"] != self.instance.venue:
            raise serializers.ValidationError({"journal_slug": "The journal cannot be changed."})
        if "call_slug" in attrs:
            slug = attrs.pop("call_slug")
            if slug:
                edition = Edition.objects.filter(venue=venue, slug=slug).first()
                if not edition or edition.status != Edition.Status.CFP_OPEN:
                    raise serializers.ValidationError({"call_slug": "This call is not open."})
                attrs["edition"] = edition
            else:
                attrs["edition"] = None
        at = attrs.get("article_type")
        if at and (at.venue_id != venue.pk or not at.author_can_submit):
            raise serializers.ValidationError({"article_type": "Not available for this journal."})
        return attrs

    def _apply(self, instance, attrs):
        keywords = attrs.pop("keywords", None)
        agreed = attrs.pop("license_agreed", None)
        for k, v in attrs.items():
            setattr(instance, k, v)
        if agreed is not None:
            instance.license_agreed_at = (
                (instance.license_agreed_at or timezone.now()) if agreed else None
            )
        instance.save()
        if keywords is not None:
            instance.keywords.set([k for k in map(Keyword.get_or_create_clean, keywords) if k])
        return instance

    def create(self, validated):
        user = self.context["request"].user
        sub = self._apply(Submission(submitter=user), validated)
        SubmissionAuthor.objects.create(
            submission=sub,
            user=user,
            given_name=user.given_name or user.email.split("@")[0],
            family_name=user.family_name or "",
            email=user.email,
            affiliation=user.affiliation or "",
            country=user.country or "",
            orcid_id=user.orcid_id or "",
            is_corresponding=True,
        )
        return sub

    def update(self, instance, validated):
        return self._apply(instance, validated)


def upload_round(s: Submission) -> int:
    if s.status == Submission.Status.REVISION_REQUESTED:
        return s.current_round + 1
    return s.current_round
