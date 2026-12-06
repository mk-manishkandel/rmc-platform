from rest_framework import serializers

from apps.venues.serializers import EditionSummarySerializer

from .models import Article, ArticleAuthor


class AuthorSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = ArticleAuthor
        fields = [
            "full_name",
            "given_name",
            "family_name",
            "affiliation",
            "orcid_id",
            "is_corresponding",
        ]


class ArticleListSerializer(serializers.ModelSerializer):
    authors = AuthorSerializer(many=True, read_only=True)
    article_type = serializers.CharField(source="article_type.name", default=None)
    edition = serializers.SlugRelatedField(slug_field="slug", read_only=True)
    pages = serializers.CharField(read_only=True)

    class Meta:
        model = Article
        fields = [
            "slug",
            "title",
            "authors",
            "article_type",
            "edition",
            "pages",
            "doi",
            "published_at",
            "status",
        ]


class ArticleDetailSerializer(ArticleListSerializer):
    keywords = serializers.SlugRelatedField(slug_field="name", many=True, read_only=True)
    edition = EditionSummarySerializer(read_only=True)
    venue = serializers.SerializerMethodField()
    doi_url = serializers.CharField(read_only=True)
    pdf_url = serializers.CharField(read_only=True)

    class Meta(ArticleListSerializer.Meta):
        fields = ArticleListSerializer.Meta.fields + [
            "venue",
            "abstract",
            "keywords",
            "language",
            "doi_url",
            "pdf_url",
            "nepjol_url",
            "first_page",
            "last_page",
            "received_at",
            "revised_at",
            "accepted_at",
            "license",
            "rights",
            "references",
            "version",
            "source",
        ]

    def get_venue(self, article) -> dict:
        v = article.venue
        return {
            "slug": v.slug,
            "name": v.name,
            "short_name": v.short_name,
            "issn_online": v.issn_online,
            "issn_print": v.issn_print,
            "publisher": v.publisher,
        }
