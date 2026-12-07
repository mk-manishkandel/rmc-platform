from django.db import migrations


def forwards(apps, schema_editor):
    from apps.conferences.importer import load

    load(apps.get_model)


class Migration(migrations.Migration):
    dependencies = [("conferences", "0001_initial")]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
