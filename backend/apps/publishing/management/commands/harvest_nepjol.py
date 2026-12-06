from django.core.management.base import BaseCommand, CommandError

from apps.publishing.oai import harvest_venue
from apps.venues.models import Venue


class Command(BaseCommand):
    help = "Harvest article metadata from NepJOL's OAI-PMH feed (read-only)."

    def add_arguments(self, parser):
        parser.add_argument("venue", nargs="?", help="Journal slug (default: all with a feed)")
        parser.add_argument("--full", action="store_true", help="Ignore the last run date")

    def handle(self, *args, venue=None, full=False, **opts):
        venues = Venue.objects.exclude(oai_endpoint="")
        if venue:
            venues = venues.filter(slug=venue)
            if not venues:
                raise CommandError(f"No journal '{venue}' with an OAI endpoint.")
        for v in venues:
            run = harvest_venue(v, incremental=not full)
            self.stdout.write(
                f"{v.slug}: {run.status} — seen {run.records_seen}, created {run.created}, "
                f"updated {run.updated}, removed {run.deleted}"
            )
            if run.log:
                self.stdout.write(run.log)
