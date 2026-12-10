"""A small table editor for text typed one row per line ("a | b | c").

The field is still stored as plain lines, so nothing else changes; the widget
only makes it easier to read and edit. Without JavaScript the plain textarea
shows instead.
"""

import json

from django import forms


class RowsWidget(forms.Textarea):
    template_name = "conferences/rows_widget.html"

    def __init__(self, columns, item="row", optional_first=False, wide_last=False, attrs=None):
        """columns: [(label, placeholder, width[, choices])], width a CSS length or ""
        for flexible. A column with choices is a dropdown; its placeholder is the
        empty option.

        optional_first: the first column may be empty and is then left out of the
        line (a paper without an ID is stored as "Authors | Title").

        wide_last: show the last column (a long title) on its own line under the
        others, spanning from the second column to the end.
        """
        super().__init__(attrs)
        self.columns = columns
        self.item = item
        self.optional_first = optional_first
        self.wide_last = wide_last

    def get_context(self, name, value, attrs):
        ctx = super().get_context(name, value, attrs)
        ctx["rows_config"] = json.dumps(
            {
                "columns": [
                    {
                        "label": c[0],
                        "placeholder": c[1],
                        "width": c[2],
                        "choices": list(c[3]) if len(c) > 3 else None,
                    }
                    for c in self.columns
                ],
                "item": self.item,
                "optionalFirst": self.optional_first,
                "wideLast": self.wide_last,
            }
        )
        return ctx

    class Media:
        css = {"all": ["conferences/rows.css"]}
        js = ["conferences/rows.js"]


def parse_rows(text: str, n: int, optional_first: bool = False) -> list[list[str]]:
    """Split stored lines into n cells each, exactly as rows.js does in the editor."""
    rows = []
    for line in (text or "").splitlines():
        line = line.strip()
        if not line:
            continue
        parts = [p.strip() for p in line.split("|")]
        if optional_first and len(parts) == n - 1:
            parts.insert(0, "")
        if len(parts) > n:
            parts = parts[: n - 1] + [" | ".join(parts[n - 1 :])]
        rows.append(parts + [""] * (n - len(parts)))
    return rows


def rows_table(widget: RowsWidget, text: str):
    """The read-only view of a rows field: the same columns as the editor, as a table."""
    from django.utils.html import format_html, format_html_join
    from django.utils.safestring import mark_safe

    labels = [c[0] for c in widget.columns]
    rows = parse_rows(text, len(labels), widget.optional_first)
    if not rows:
        return "—"
    cell = "padding:.4rem .6rem;border-bottom:1px solid rgba(128,128,128,.2);vertical-align:top;"
    th = cell + "text-align:left;font-weight:600;font-size:.75rem;opacity:.7;"
    head = format_html_join("", '<th style="{}">{}</th>', ((th, label) for label in labels))
    body = mark_safe(
        "".join(
            format_html(
                "<tr>{}</tr>",
                format_html_join("", '<td style="{}">{}</td>', ((cell, c) for c in r)),
            )
            for r in rows
        )
    )
    return format_html(
        # Unfold caps read-only values at max-w-2xl; let this table use the full row.
        "<style>.readonly:has(> .rows-readonly){{max-width:none}}</style>"
        '<table class="rows-readonly" '
        'style="width:100%;border-collapse:collapse;font-size:.875rem">'
        "<thead><tr>{}</tr></thead><tbody>{}</tbody></table>",
        head,
        body,
    )


class ReadonlyRowsMixin:
    """For people who may view but not edit: show rows fields as a table, not raw lines.

    rows_fields maps a model field name to its RowsWidget. Editors keep the widget;
    view-only users get "<name>_table" in its place, rendered by rows_table().
    """

    rows_fields: dict = {}

    def _view_only(self, request, obj) -> bool:
        return not self.has_change_permission(request, obj)

    def _swap(self, fields):
        def one(f):
            if isinstance(f, (list, tuple)):
                return type(f)(one(x) for x in f)
            return f"{f}_table" if f in self.rows_fields else f

        return [one(f) for f in fields]

    def get_fields(self, request, obj=None):
        fields = super().get_fields(request, obj)
        return self._swap(fields) if self._view_only(request, obj) else fields

    def get_readonly_fields(self, request, obj=None):
        readonly = list(super().get_readonly_fields(request, obj))
        if self._view_only(request, obj):
            readonly += [f"{name}_table" for name in self.rows_fields]
        return readonly

    def __getattr__(self, name):
        if name.endswith("_table") and name[: -len("_table")] in type(self).rows_fields:
            field = name[: -len("_table")]
            widget = type(self).rows_fields[field]

            def show(obj):
                return rows_table(widget, getattr(obj, field, "") if obj else "")

            show.short_description = field.replace("_", " ").capitalize()
            return show
        raise AttributeError(name)
