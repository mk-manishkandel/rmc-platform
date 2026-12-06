from django.contrib import admin

from .models import (
    ArticleType,
    Edition,
    EditorialBoardMember,
    RoleAssignment,
    Section,
    Venue,
    Volume,
)


class ArticleTypeInline(admin.TabularInline):
    model = ArticleType
    extra = 0


class BoardInline(admin.TabularInline):
    model = EditorialBoardMember
    extra = 0
    autocomplete_fields = ["user"]


@admin.register(Venue)
class VenueAdmin(admin.ModelAdmin):
    list_display = ["name", "short_name", "kind", "publishing_host", "is_active"]
    prepopulated_fields = {"slug": ("short_name",)}
    inlines = [ArticleTypeInline, BoardInline]


@admin.register(Volume)
class VolumeAdmin(admin.ModelAdmin):
    list_display = ["venue", "number", "year"]
    list_filter = ["venue"]


@admin.register(Edition)
class EditionAdmin(admin.ModelAdmin):
    list_display = ["title", "venue", "volume", "kind", "status", "cfp_closes_at", "published_at"]
    list_filter = ["venue", "kind", "status"]
    search_fields = ["title", "theme"]
    prepopulated_fields = {"slug": ("title",)}


@admin.register(Section)
class SectionAdmin(admin.ModelAdmin):
    list_display = ["title", "venue", "edition", "is_open", "order"]
    list_filter = ["venue"]


@admin.register(RoleAssignment)
class RoleAssignmentAdmin(admin.ModelAdmin):
    list_display = ["user", "role", "venue", "edition", "section", "is_active"]
    list_filter = ["role", "venue", "is_active"]
    autocomplete_fields = ["user"]
