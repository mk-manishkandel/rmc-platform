from django.apps import AppConfig


class ConferencesConfig(AppConfig):
    name = "apps.conferences"
    label = "conferences"
    verbose_name = "Conferences"

    def ready(self):
        from django.db import transaction
        from django.db.models.signals import post_delete

        from .models import Registration

        def registration_deleted(sender, instance, **kwargs):
            # Its people (badges) go too; only confirmed registrations belong on the list.
            from . import people

            conf = instance.conference
            transaction.on_commit(lambda: people.sync(conf))

        post_delete.connect(registration_deleted, sender=Registration, weak=False)
