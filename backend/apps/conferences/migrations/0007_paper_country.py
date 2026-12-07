"""Papers gain a Country column: "ID | Presenter | Authors | Country | Title".

Existing lines get an empty Country, except the 2026 papers, which take their
authors' countries (each once, in author order) from the RMC's paper list.
"""

import json
import re
import unicodedata
from pathlib import Path

from django.db import migrations

DATA = Path(__file__).resolve().parent.parent / "data" / "bicic-2026-authors.json"


def key(title: str) -> str:
    t = unicodedata.normalize("NFKC", title).replace("’", "'")
    return re.sub(r"[^a-z0-9]+", " ", t.lower()).strip()


def forwards(apps, schema_editor):
    countries = {key(p["title"]): ", ".join(p["countries"]) for p in json.loads(DATA.read_text())}
    Session = apps.get_model("conferences", "Session")
    for s in Session.objects.all():
        is_2026 = s.conference.slug == "bicic-2026"
        out = []
        for line in s.papers.splitlines():
            parts = [p.strip() for p in line.split("|")]
            if len(parts) == 4:  # ID | Presenter | Authors | Title
                country = countries.get(key(parts[3]), "") if is_2026 else ""
                line = " | ".join(parts[:3] + [country, parts[3]])
            out.append(line)
        new = "\n".join(out)
        if new != s.papers:
            s.papers = new
            s.save(update_fields=["papers"])


class Migration(migrations.Migration):
    dependencies = [("conferences", "0006_bicic_2026_authors")]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
