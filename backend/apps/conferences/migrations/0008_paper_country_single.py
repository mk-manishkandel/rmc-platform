"""Country is now one value, the presenter's country, picked from a list.

Two 2026 papers listed "Nepal, India" (presenter and co-author); the first
country listed is the presenter's.
"""

from django.db import migrations


def forwards(apps, schema_editor):
    Session = apps.get_model("conferences", "Session")
    for s in Session.objects.all():
        out = []
        for line in s.papers.splitlines():
            parts = [p.strip() for p in line.split("|")]
            if len(parts) >= 5 and "," in parts[3]:
                parts[3] = parts[3].split(",")[0].strip()
                line = " | ".join(parts)
            out.append(line)
        new = "\n".join(out)
        if new != s.papers:
            s.papers = new
            s.save(update_fields=["papers"])


class Migration(migrations.Migration):
    dependencies = [("conferences", "0007_paper_country")]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
