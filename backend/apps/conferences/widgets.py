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
