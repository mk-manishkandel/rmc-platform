from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from unfold.admin import ModelAdmin
from unfold.contrib.filters.admin import ChoicesDropdownFilter
from unfold.decorators import display
from unfold.forms import AdminPasswordChangeForm, UserChangeForm, UserCreationForm

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin, ModelAdmin):
    form = UserChangeForm
    add_form = UserCreationForm
    change_password_form = AdminPasswordChangeForm

    ordering = ["-date_joined"]
    list_display = ["person", "phone", "affiliation", "status_label", "staff_label", "date_joined"]
    list_filter = [
        ("status", ChoicesDropdownFilter),
        "is_staff",
        "is_superuser",
        "is_active",
    ]
    list_filter_submit = True
    search_fields = ["email", "given_name", "family_name", "affiliation", "orcid_id", "phone"]
    filter_horizontal = ["groups", "user_permissions", "expertise"]
    readonly_fields = ["last_login", "date_joined", "email_bounced_at"]
    warn_unsaved_form = True
    fieldsets = (
        (
            "Account",
            {"classes": ["tab"], "fields": ("email", "password", "status", "is_active")},
        ),
        (
            "Profile",
            {
                "classes": ["tab"],
                "fields": (
                    ("title", "given_name", "family_name"),
                    ("affiliation", "department"),
                    ("phone", "country", "orcid_id"),
                    "bio",
                    "photo",
                ),
            },
        ),
        (
            "Reviewing",
            {"classes": ["tab"], "fields": ("expertise", "is_reviewer_available")},
        ),
        (
            "Preferences",
            {"classes": ["tab"], "fields": ("timezone", "language")},
        ),
        (
            "Permissions",
            {"classes": ["tab"], "fields": ("is_staff", "is_superuser", "groups")},
        ),
        (
            "Activity",
            {"classes": ["tab"], "fields": ("last_login", "date_joined", "email_bounced_at")},
        ),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "given_name", "family_name", "password1", "password2"),
            },
        ),
    )

    @display(description="User", header=True, ordering="family_name")
    def person(self, obj):
        initials = "".join(p[0] for p in [obj.given_name, obj.family_name] if p).upper()
        return [obj.full_name or obj.email, obj.email, initials or obj.email[:1].upper()]

    @display(
        description="Status",
        ordering="status",
        label={
            "active": "success",
            "invited": "info",
            "deactivated": "warning",
            "anonymized": "danger",
        },
    )
    def status_label(self, obj):
        return obj.status, obj.get_status_display()

    @display(description="Access", label={"Superuser": "primary", "Staff": "info"})
    def staff_label(self, obj):
        if obj.is_superuser:
            return "Superuser"
        return "Staff" if obj.is_staff else ""
