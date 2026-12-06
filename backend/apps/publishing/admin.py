from django.contrib import admin, messages

from .models import Article, ArticleAuthor, HarvestRun
from .oai import harvest_venue


class AuthorInline(admin.TabularInline):
    model = ArticleAuthor
    extra = 0


@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    list_display = ["title", "venue", "edition", "pages", "doi", "source", "is_public"]
    list_filter = ["venue", "edition", "source", "status", "is_public"]
    search_fields = ["title", "doi", "authors__family_name", "authors__given_name"]
    autocomplete_fields = ["keywords"]
    inlines = [AuthorInline]
    readonly_fields = ["view_count", "download_count", "oai_identifier"]


@admin.register(HarvestRun)
class HarvestRunAdmin(admin.ModelAdmin):
    list_display = ["venue", "started_at", "status", "records_seen", "created", "updated"]
    list_filter = ["venue", "status"]
    readonly_fields = [f.name for f in HarvestRun._meta.fields]
    actions = ["run_again"]

    @admin.action(description="Harvest these journals again now (full)")
    def run_again(self, request, queryset):
        for venue in {r.venue for r in queryset}:
            run = harvest_venue(venue, incremental=False)
            messages.info(
                request, f"{venue}: {run.status}, {run.created} new, {run.updated} updated"
            )
