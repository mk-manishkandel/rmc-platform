"""Calendar entries for a confirmed registration: an .ics file and Google/Outlook links.

Conferences have dates but no times, so the event is all-day over the conference days.
"""

from datetime import timedelta
from urllib.parse import urlencode

from django.conf import settings
from django.utils import timezone

from .models import Registration


def _event(reg: Registration) -> dict:
    c = reg.conference
    lines = [f"{c.edition}: {c.name}", f"Registration: {reg.reference}"]
    if reg.title:
        lines.append(f"Paper: {reg.title}" + (f" ({reg.paper_id})" if reg.paper_id else ""))
    lines += [
        f"Attending: {reg.get_mode_display()}",
        f"Details: {c.get_absolute_url()}",
    ]
    return {
        "title": c.short,
        "start": c.start_date,
        "end": c.last_day + timedelta(days=1),  # all-day events end the day after
        "location": c.venue,
        "details": "\n".join(lines),
    }


def links(reg: Registration) -> dict:
    e = _event(reg)
    google = "https://calendar.google.com/calendar/render?" + urlencode(
        {
            "action": "TEMPLATE",
            "text": e["title"],
            "dates": f"{e['start']:%Y%m%d}/{e['end']:%Y%m%d}",
            "location": e["location"],
            "details": e["details"],
        }
    )
    outlook = "https://outlook.live.com/calendar/0/deeplink/compose?" + urlencode(
        {
            "path": "/calendar/action/compose",
            "rru": "addevent",
            "subject": e["title"],
            "startdt": e["start"].isoformat(),
            "enddt": e["end"].isoformat(),
            "allday": "true",
            "location": e["location"],
            "body": e["details"],
        }
    )
    return {
        "google": google,
        "outlook": outlook,
        "ics": f"/api/v1/registrations/{reg.pk}/calendar.ics",
    }


def _escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def _fold(line: str) -> str:
    """Lines longer than 75 octets continue on the next line after a space (RFC 5545)."""
    out, cur = [], b""
    for ch in line:
        b = ch.encode()
        if len(cur) + len(b) > 75:
            out.append(cur.decode())
            cur = b" "
        cur += b
    out.append(cur.decode())
    return "\r\n".join(out)


def ics(reg: Registration) -> str:
    e = _event(reg)
    host = settings.SITE_URL.split("//")[-1].split("/")[0].split(":")[0]
    rows = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Research Management Cell BIC//Conferences//EN",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:registration-{reg.pk}@{host}",
        f"DTSTAMP:{timezone.now():%Y%m%dT%H%M%SZ}",
        f"DTSTART;VALUE=DATE:{e['start']:%Y%m%d}",
        f"DTEND;VALUE=DATE:{e['end']:%Y%m%d}",
        f"SUMMARY:{_escape(e['title'])}",
        f"LOCATION:{_escape(e['location'])}",
        f"DESCRIPTION:{_escape(e['details'])}",
        f"URL:{reg.conference.get_absolute_url()}",
        "TRANSP:OPAQUE",
        "END:VEVENT",
        "END:VCALENDAR",
    ]
    return "\r\n".join(_fold(r) for r in rows) + "\r\n"
