from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers

from .models import Edition, EditorialBoardMember, Venue, Volume


class MediaURLField(serializers.FileField):
    """A file's site-relative URL (the frontend fetches the API from inside Docker)."""

    def to_representation(self, value):
        return value.url if value else None


class VenueListSerializer(serializers.ModelSerializer):
    logo = MediaURLField(read_only=True)
    icon = MediaURLField(read_only=True)
    nepjol_url = serializers.CharField(read_only=True)
    article_count = serializers.IntegerField(read_only=True)
    latest_edition = serializers.SerializerMethodField()

    class Meta:
        model = Venue
        fields = [
            "slug",
            "name",
            "short_name",
            "kind",
            "tagline",
            "issn_print",
            "issn_online",
            "brand_color",
            "logo",
            "icon",
            "publishing_host",
            "nepjol_url",
            "article_count",
            "latest_edition",
        ]

    def get_latest_edition(self, venue) -> dict | None:
        ed = (
            venue.editions.filter(status=Edition.Status.PUBLISHED).order_by("-published_at").first()
        )
        return EditionSummarySerializer(ed).data if ed else None


class BoardMemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = EditorialBoardMember
        fields = ["name", "position", "affiliation"]


class VenueDetailSerializer(VenueListSerializer):
    board = serializers.SerializerMethodField()
    open_calls = serializers.SerializerMethodField()
    article_types = serializers.SerializerMethodField()

    class Meta(VenueListSerializer.Meta):
        fields = VenueListSerializer.Meta.fields + [
            "description",
            "aims_and_scope",
            "publisher",
            "contact_email",
            "default_license",
            "accepts_rolling_submissions",
            "board",
            "open_calls",
            "article_types",
        ]

    def get_article_types(self, venue) -> list[dict]:
        """Types an author can choose when submitting."""
        return [
            {"id": t.pk, "name": t.name, "word_limit": t.word_limit}
            for t in venue.article_types.filter(is_active=True, author_can_submit=True)
        ]

    def get_board(self, venue) -> list[dict]:
        return BoardMemberSerializer(venue.board_members.filter(is_visible=True), many=True).data

    def get_open_calls(self, venue) -> list[dict]:
        """Calls that are open now or announced for later (not yet closed)."""
        eds = (
            venue.editions.filter(status=Edition.Status.CFP_OPEN)
            .filter(Q(cfp_closes_at__isnull=True) | Q(cfp_closes_at__gt=timezone.now()))
            .order_by("cfp_closes_at")
        )
        return EditionSummarySerializer(eds, many=True).data


class VolumeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Volume
        fields = ["number", "year", "title"]


class EditionSummarySerializer(serializers.ModelSerializer):
    volume = VolumeSerializer(read_only=True)
    cover_image = MediaURLField(read_only=True)
    article_count = serializers.SerializerMethodField()
    is_accepting_submissions = serializers.BooleanField(read_only=True)

    class Meta:
        model = Edition
        fields = [
            "slug",
            "title",
            "kind",
            "number",
            "volume",
            "theme",
            "cover_image",
            "status",
            "published_at",
            "cfp_opens_at",
            "cfp_closes_at",
            "review_mode",
            "nepjol_issue_url",
            "article_count",
            "is_accepting_submissions",
        ]

    def get_article_count(self, edition) -> int:
        return getattr(edition, "article_count", None) or edition.articles.count()


class EditionDetailSerializer(EditionSummarySerializer):
    class Meta(EditionSummarySerializer.Meta):
        fields = EditionSummarySerializer.Meta.fields + ["description"]
