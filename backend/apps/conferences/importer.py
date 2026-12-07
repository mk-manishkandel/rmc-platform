"""Load conferences from the JSON the site used before they moved to the database.

Used by migration 0002 (so the four past conferences appear without retyping)
and by the tests. Photos are referenced by file name: the files are already in
MEDIA_ROOT/conferences/.
"""

import json
from datetime import date
from pathlib import Path

DATA = Path(__file__).parent / "data" / "conferences.json"


def _img(name: str | None) -> str:
    return f"conferences/{name}" if name else ""


def _people(model, conf, people, **extra):
    model.objects.bulk_create(
        model(
            conference=conf,
            name=p["name"],
            role=p.get("role", ""),
            affiliation=p.get("affiliation", ""),
            photo=_img(p.get("photo")),
            order=i,
            **extra,
        )
        for i, p in enumerate(people)
    )


def load(get_model, path: Path = DATA) -> int:
    M = {
        n: get_model("conferences", n)
        for n in (
            "Conference",
            "Stat",
            "Guest",
            "Speaker",
            "CommitteeMember",
            "ProgramItem",
            "Session",
            "Panel",
            "Photo",
            "Document",
        )
    }
    created = 0
    for c in json.loads(path.read_text()):
        if M["Conference"].objects.filter(slug=c["slug"]).exists():
            continue
        conf = M["Conference"].objects.create(
            status="published",
            slug=c["slug"],
            edition=c["edition"],
            name=c["name"],
            short=c["short"],
            start_date=date.fromisoformat(c["start"]),
            dates=c["dates"],
            venue=c["venue"],
            theme=c["theme"],
            summary="\n\n".join(c["summary"]),
            topics="\n".join(c.get("topics", [])),
            objectives="\n".join(c.get("objectives", [])),
            support=c.get("support", ""),
            plenary_title=c.get("plenaryTitle", "Keynote speakers"),
            team=c.get("team", ""),
            source=c.get("source", ""),
        )
        created += 1
        M["Stat"].objects.bulk_create(
            M["Stat"](conference=conf, value=v, label=lbl, order=i)
            for i, (v, lbl) in enumerate(c["stats"])
        )
        _people(M["Guest"], conf, c.get("guests", []))
        _people(M["Speaker"], conf, c.get("plenary", []))
        committee_rows = [
            (com["title"], p) for com in c.get("committees", []) for p in com["members"]
        ]
        M["CommitteeMember"].objects.bulk_create(
            M["CommitteeMember"](
                conference=conf,
                committee=title,
                name=p["name"],
                role=p.get("role", ""),
                affiliation=p.get("affiliation", ""),
                photo=_img(p.get("photo")),
                order=i,
            )
            for i, (title, p) in enumerate(committee_rows)
        )
        i = 0
        for day in c.get("program", []):
            for row in day["items"]:
                M["ProgramItem"].objects.create(
                    conference=conf,
                    day=day["day"],
                    time=row[0],
                    item=row[1],
                    who=row[2] if len(row) > 2 else "",
                    order=i,
                )
                i += 1
        for i, s in enumerate(c.get("sessions", [])):
            M["Session"].objects.create(
                conference=conf,
                number=s["number"],
                title=s["title"],
                when=s["when"],
                room=s.get("room", ""),
                chair=s.get("chair", ""),
                moderator=s.get("moderator", ""),
                online=s.get("online", False),
                # Old format; migration 0004 adds the Presenter column.
                papers="\n".join(
                    " | ".join([p[2], p[0], p[1]] if len(p) > 2 and p[2] else [p[0], p[1]])
                    for p in s["papers"]
                ),
                order=i,
            )
        for i, p in enumerate(c.get("panels", [])):
            M["Panel"].objects.create(
                conference=conf,
                title=p["title"],
                when=p.get("when", ""),
                text=p.get("text", ""),
                moderator=p.get("moderator", ""),
                members="\n".join(
                    " | ".join([m["name"], m["affiliation"]]) if m.get("affiliation") else m["name"]
                    for m in p["members"]
                ),
                order=i,
            )
        M["Photo"].objects.bulk_create(
            M["Photo"](conference=conf, image=_img(f), order=i)
            for i, f in enumerate(c.get("photos", []))
        )
        M["Document"].objects.bulk_create(
            M["Document"](conference=conf, label=d["label"], note=d["note"], url=d["href"], order=i)
            for i, d in enumerate(c.get("materials", []))
        )
    return created
