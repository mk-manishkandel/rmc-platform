from celery import shared_task

from apps.venues.models import Venue

from .oai import harvest_venue


@shared_task
def harvest_venue_task(venue_id: int, incremental: bool = True) -> dict:
    run = harvest_venue(Venue.objects.get(pk=venue_id), incremental=incremental)
    return {"run": run.pk, "status": run.status, "created": run.created, "updated": run.updated}


@shared_task
def harvest_all_venues() -> list[dict]:
    venues = Venue.objects.filter(is_active=True).exclude(oai_endpoint="")
    return [harvest_venue_task(v.pk) for v in venues]
