"""Papers gain a Presenter column: "ID | Presenter | Authors | Title".

Old lines were "ID | Authors | Title" or "Authors | Title". The presenter is
taken to be the first author. Where only one name was listed (the 2026
schedule names presenters only), that name becomes the presenter and Authors
is left empty.
"""

import re

from django.db import migrations


def convert(line: str) -> str:
    parts = [p.strip() for p in line.split("|")]
    if len(parts) >= 4:
        return line
    if len(parts) == 3:
        pid, authors, title = parts
    elif len(parts) == 2:
        pid, (authors, title) = "", parts
    else:
        return line
    names = [n.strip() for n in re.split(r",| and |&", authors) if n.strip()]
    presenter = names[0] if names else ""
    if len(names) <= 1:
        authors = ""
    return " | ".join([pid, presenter, authors, title])


def forwards(apps, schema_editor):
    Session = apps.get_model("conferences", "Session")
    for s in Session.objects.all():
        new = "\n".join(convert(line) for line in s.papers.splitlines() if line.strip())
        if new != s.papers:
            s.papers = new
            s.save(update_fields=["papers"])


class Migration(migrations.Migration):
    dependencies = [("conferences", "0003_table_help")]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
