"""Public read-only API: the shape matches the frontend's Conference type."""

from pathlib import Path

from django.db.models import Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Conference, lines


def person(p) -> dict:
    out = {"name": p.name}
    for key in ("role", "affiliation"):
        if getattr(p, key):
            out[key] = getattr(p, key)
    if p.photo:
        out["photo"] = Path(p.photo.name).name
    return out


def summary(c: Conference) -> dict:
    return {
        "slug": c.slug,
        "edition": c.edition,
        "name": c.name,
        "short": c.short,
        "year": c.start_date.year,
        "dates": c.dates,
        "start": c.start_date.isoformat(),
        "venue": c.venue,
        "stats": [[s.value, s.label] for s in c.stats.all()],
        "hasSessions": c.n_sessions > 0,
        # Not over yet (Nepal time); upcoming ones are listed apart from the archive.
        "upcoming": c.last_day >= timezone.localdate(),
        "registrationOpen": c.registration_open,
    }


def detail(c: Conference) -> dict:
    data = summary(c)
    program: dict[str, list] = {}
    for it in c.program.all():
        program.setdefault(it.day, []).append([it.time, it.item] + ([it.who] if it.who else []))
    committees: dict[str, list] = {}
    for m in c.committee_members.all():
        committees.setdefault(m.committee, []).append(person(m))
    data |= {
        "theme": c.theme,
        "summary": [p.strip() for p in c.summary.replace("\r", "").split("\n\n") if p.strip()],
        "topics": lines(c.topics),
        "objectives": lines(c.objectives),
        "support": c.support,
        "guests": [person(g) for g in c.guests.all()],
        "plenaryTitle": c.plenary_title,
        "plenary": [person(s) for s in c.speakers.all()],
        "program": [{"day": d, "items": items} for d, items in program.items()],
        "sessions": [
            {
                "number": s.number,
                "title": s.title,
                "when": s.when,
                "room": s.room,
                "chair": s.chair,
                "moderator": s.moderator,
                "online": s.online,
                "papers": s.programme_rows(),
            }
            for s in c.sessions.all()
        ],
        "panels": [
            {
                "title": p.title,
                "when": p.when,
                "text": p.text,
                "moderator": p.moderator,
                "members": p.member_rows(),
            }
            for p in c.panels.all()
        ],
        "committees": [{"title": t, "members": m} for t, m in committees.items()],
        "team": c.team,
        "photos": [Path(p.image.name).name for p in c.photos.all()],
        "materials": [
            {"label": d.label, "note": d.note, "href": d.href} for d in c.documents.all()
        ],
        "source": c.source,
    }
    return data


def published():
    return (
        Conference.objects.filter(status=Conference.Status.PUBLISHED)
        .annotate(n_sessions=Count("sessions"))
        .order_by("-start_date")
        .prefetch_related("stats")
    )


class ConferenceListView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response([summary(c) for c in published()])


class ConferenceDetailView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, slug):
        c = get_object_or_404(
            published().prefetch_related(
                "guests",
                "speakers",
                "committee_members",
                "program",
                "sessions",
                "panels",
                "photos",
                "documents",
            ),
            slug=slug,
        )
        return Response(detail(c))
