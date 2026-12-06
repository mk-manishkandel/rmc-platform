import os

from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("rmc")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    # Pick up newly published NepJOL articles (and their DOIs) every night, Nepal time.
    "harvest-nepjol-nightly": {
        "task": "apps.publishing.tasks.harvest_all_venues",
        "schedule": crontab(hour=2, minute=17),
    },
}
