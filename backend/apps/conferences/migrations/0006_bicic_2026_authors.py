"""Full author lists for the 2026 papers, from the RMC's paper list.

Papers are matched by title. The presenter column is left as it is; Authors
gets everyone, presenter first, when a paper has co-authors.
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


def join(names: list[str]) -> str:
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + " and " + names[-1]


def forwards(apps, schema_editor):
    authors = {key(p["title"]): p["authors"] for p in json.loads(DATA.read_text())}
    Session = apps.get_model("conferences", "Session")
    for s in Session.objects.filter(conference__slug="bicic-2026"):
        out = []
        for line in s.papers.splitlines():
            parts = [p.strip() for p in line.split("|")]
            if len(parts) >= 4:
                names = authors.get(key(" | ".join(parts[3:])))
                if names and len(names) > 1:
                    parts[2] = join(names)
                line = " | ".join(parts)
            out.append(line)
        new = "\n".join(out)
        if new != s.papers:
            s.papers = new
            s.save(update_fields=["papers"])


class Migration(migrations.Migration):
    dependencies = [("conferences", "0005_paper_help")]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
