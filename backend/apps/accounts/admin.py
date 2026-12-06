from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ["email"]
    list_display = ["email", "full_name", "affiliation", "status", "is_staff", "date_joined"]
    list_filter = ["status", "is_staff", "is_superuser", "is_active"]
    search_fields = ["email", "given_name", "family_name", "affiliation", "orcid_id"]
    filter_horizontal = ["groups", "user_permissions", "expertise"]
    fieldsets = (
        (None, {"fields": ("email", "password", "status")}),
        (
            "Profile",
            {
                "fields": (
                    "title",
                    "given_name",
                    "family_name",
                    "affiliation",
                    "department",
                    "country",
                    "orcid_id",
                    "bio",
                    "photo",
                    "expertise",
                    "timezone",
                    "language",
                    "is_reviewer_available",
                )
            },
        ),
        ("Permissions", {"fields": ("is_active", "is_staff", "is_superuser", "groups")}),
        ("Dates", {"fields": ("last_login", "date_joined", "email_bounced_at")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("email", "given_name", "password1", "password2")}),
    )
