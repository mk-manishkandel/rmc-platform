"""A permission picker staff can read: one row per kind of record, one box per action.

Django's stock picker lists 188 lines like "Journals | volume | Can change volume" in two
boxes with arrow buttons. Every permission here is one of four actions on one model,
so a grid of View / Add / Edit / Delete per model says the same thing at a glance.
Rarely needed technical models sit in a collapsed section; they are still rendered,
so saving the form never drops a permission a group already has.
"""

from dataclasses import dataclass, field

from django import forms
from django.apps import apps
from django.contrib.auth.models import Permission

ACTIONS = (("view", "View"), ("add", "Add"), ("change", "Edit"), ("delete", "Delete"))

# Infrastructure and sign-in plumbing: shown collapsed under one heading.
SYSTEM_APPS = frozenset(
    {"account", "admin", "auditlog", "contenttypes", "mfa", "sessions", "sites", "socialaccount"}
)
SYSTEM_TITLE = "System & sign-in (rarely needed)"

# Plainer headings where the app name is developer-speak.
SECTION_TITLES = {
    "accounts": "People & access",
    "auth": "People & access",
    "core": "Website & contact",
}


@dataclass
class Cell:
    action: str
    perm_id: str | None
    checked: bool = False


@dataclass
class Row:
    label: str
    cells: list[Cell]
    extras: list[tuple[str, str, bool]] = field(default_factory=list)  # (id, name, checked)

    @property
    def all_checked(self) -> bool:
        checked = [c.checked for c in self.cells if c.perm_id] + [e[2] for e in self.extras]
        return bool(checked) and all(checked)


@dataclass
class Section:
    title: str
    rows: list[Row]
    collapsed: bool = False

    @property
    def any_checked(self) -> bool:
        return any(c.checked for r in self.rows for c in r.cells) or any(
            e[2] for r in self.rows for e in r.extras
        )


def _app_title(app_label: str) -> str:
    if app_label in SECTION_TITLES:
        return SECTION_TITLES[app_label]
    try:
        return str(apps.get_app_config(app_label).verbose_name)
    except LookupError:
        return app_label.title()


def _row_for(content_type, perms: list[Permission], chosen: set[str]) -> Row | None:
    model = content_type.model_class()
    if model is None:  # stale content type for a deleted model
        return None
    by_codename = {p.codename: p for p in perms}
    cells = []
    for action, label in ACTIONS:
        perm = by_codename.pop(f"{action}_{content_type.model}", None)
        pk = str(perm.pk) if perm else None
        cells.append(Cell(label, pk, pk in chosen if pk else False))
    extras = [(str(p.pk), p.name, str(p.pk) in chosen) for p in by_codename.values()]
    label = str(model._meta.verbose_name_plural)
    return Row(label=label[:1].upper() + label[1:], cells=cells, extras=extras)


def build_sections(chosen: set[str]) -> list[Section]:
    grouped: dict = {}
    for perm in Permission.objects.select_related("content_type").order_by("codename"):
        grouped.setdefault(perm.content_type, []).append(perm)

    main: dict[str, list[Row]] = {}
    system: list[Row] = []
    for ct, perms in grouped.items():
        row = _row_for(ct, perms, chosen)
        if row is None:
            continue
        if ct.app_label in SYSTEM_APPS:
            system.append(row)
        else:
            main.setdefault(_app_title(ct.app_label), []).append(row)

    sections = [
        Section(title, sorted(rows, key=lambda r: r.label)) for title, rows in sorted(main.items())
    ]
    if system:
        sections.append(Section(SYSTEM_TITLE, sorted(system, key=lambda r: r.label), True))
    return sections


class PermissionMatrixWidget(forms.Widget):
    template_name = "core/permission_matrix.html"
    actions = ACTIONS

    def format_value(self, value) -> set[str]:
        return {str(getattr(v, "pk", v)) for v in (value or [])}

    def value_from_datadict(self, data, files, name):
        return data.getlist(name) if hasattr(data, "getlist") else data.get(name, [])

    def value_omitted_from_data(self, data, files, name) -> bool:
        return False  # unticked boxes send nothing; that means "no permissions"

    def get_context(self, name, value, attrs):
        context = super().get_context(name, value, attrs)
        context["widget"]["sections"] = build_sections(context["widget"]["value"])
        context["widget"]["actions"] = ACTIONS
        return context


class PermissionMatrixMixin:
    """Admin mixin: render the named many-to-many permission fields as the grid."""

    permission_matrix_fields = ("permissions",)

    def formfield_for_manytomany(self, db_field, request, **kwargs):
        if db_field.name in self.permission_matrix_fields:
            kwargs["widget"] = PermissionMatrixWidget()
            kwargs["help_text"] = ""
        return super().formfield_for_manytomany(db_field, request, **kwargs)
