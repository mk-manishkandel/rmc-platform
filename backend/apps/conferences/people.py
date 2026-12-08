"""Build a conference's people list (for badges and certificates) from what is already entered.

Sources: confirmed registrations (the presenting author and attending co-authors, or the registrant
for attendee categories), papers in the session programme (presenter and co-authors), guests,
keynote speakers, session chairs and moderators, panel moderators and panellists, and
committee members. Someone in several roles appears once, with the role whose `order` is
lowest; the other roles are kept in `sources`.
"""

from dataclasses import dataclass, field

from django.db import transaction

from apps.core.countries import COUNTRIES

from .models import BadgeRole, Conference, ConferencePerson, Registration, person_key

# key, name, colour, order (lower wins when someone has several roles)
DEFAULT_ROLES = [
    ("chief-guest", "Chief Guest", "#b91c1c", 10),
    ("guest", "Guest", "#dc2626", 20),
    ("keynote", "Keynote Speaker", "#7c3aed", 30),
    ("chair", "Session Chair", "#1e3a8a", 40),
    ("moderator", "Moderator", "#1d4ed8", 50),
    ("panellist", "Panellist", "#0f766e", 60),
    ("committee", "Organising Committee", "#ea580c", 70),
    ("presenter", "Presenter", "#15803d", 80),
    ("co-author", "Co-author", "#0891b2", 85),
    ("participant", "Participant", "#475569", 90),
    ("volunteer", "Volunteer", "#ca8a04", 100),
]


def roles() -> dict[str, BadgeRole]:
    """The roles by key, creating any default that is missing."""
    found = {r.key: r for r in BadgeRole.objects.all()}
    for key, name, colour, order in DEFAULT_ROLES:
        if key not in found:
            found[key] = BadgeRole.objects.create(key=key, name=name, colour=colour, order=order)
    return found


@dataclass
class Candidate:
    name: str
    role: str
    designation: str = ""
    affiliation: str = ""
    country: str = ""
    email: str = ""
    paper_id: str = ""
    paper_title: str = ""
    registration: Registration | None = None
    sources: list[str] = field(default_factory=list)


def _names(text: str) -> list[str]:
    """Session chairs/moderators are free text: allow "A and B" or "A, B"."""
    import re

    return [n.strip() for n in re.split(r",|;| and | & |\n", text or "") if n.strip()]


def candidates(c: Conference) -> list[Candidate]:
    out: list[Candidate] = []
    regs = c.registrations.filter(status=Registration.Status.CONFIRMED).select_related(
        "user", "category"
    )
    for reg in regs:
        country = COUNTRIES.get(reg.country, "")
        if reg.category.presents_paper and reg.author_list:
            presenter = next((a for a in reg.author_list if a.get("presenter")), None)
            presenter = presenter or reg.author_list[0]
            for a in reg.author_list:
                if a is not presenter and not a.get("attending"):
                    continue  # in the proceedings, but not at the conference
                out.append(
                    Candidate(
                        name=a["name"],
                        role="presenter" if a is presenter else "co-author",
                        affiliation=a.get("affiliation", ""),
                        country=country if a is presenter else "",
                        email=a.get("email", ""),
                        paper_id=reg.paper_id,
                        paper_title=reg.title,
                        registration=reg if a is presenter else None,
                        sources=[
                            f"{'Presenter' if a is presenter else 'Co-author'}, "
                            f"registration {reg.reference}"
                        ],
                    )
                )
        else:
            out.append(
                Candidate(
                    name=reg.user.full_name or reg.user.email,
                    role="participant",
                    designation=reg.designation,
                    affiliation=reg.affiliation,
                    country=country,
                    email=reg.user.email,
                    registration=reg,
                    sources=[f"Registration {reg.reference}"],
                )
            )
    # Papers listed in the session programme (also for conferences run before online
    # registration): the presenter, and every other author.
    for s in c.sessions.all():
        for authors, title, pid, presenter, country in s.paper_rows():
            names = _names(authors)
            lead = presenter or (names[0] if names else "")
            label = f"paper {pid}" if pid else f"session {s.number}"
            if lead:
                out.append(
                    Candidate(
                        name=lead, role="presenter", country=country, paper_id=pid,
                        paper_title=title, sources=[f"Presenter, {label}"],
                    )
                )  # fmt: skip
            for n in names:
                if person_key(n) != person_key(lead):
                    out.append(
                        Candidate(
                            name=n, role="co-author", paper_id=pid, paper_title=title,
                            sources=[f"Co-author, {label}"],
                        )
                    )  # fmt: skip
    for g in c.guests.all():
        chief = "chief" in g.role.lower()
        out.append(
            Candidate(
                name=g.name,
                role="chief-guest" if chief else "guest",
                affiliation=g.affiliation,
                sources=[g.role or "Guest"],
            )
        )
    for s in c.speakers.all():
        out.append(
            Candidate(
                name=s.name,
                role="keynote",
                designation=s.role,
                affiliation=s.affiliation,
                sources=[s.role or "Keynote"],
            )
        )
    for s in c.sessions.all():
        for n in _names(s.chair):
            out.append(Candidate(name=n, role="chair", sources=[f"Chair, session {s.number}"]))
        for n in _names(s.moderator):
            out.append(
                Candidate(name=n, role="moderator", sources=[f"Moderator, session {s.number}"])
            )
    for p in c.panels.all():
        for n in _names(p.moderator):
            out.append(Candidate(name=n, role="moderator", sources=[f"Moderator, {p.title}"]))
        for m in p.member_rows():
            out.append(
                Candidate(
                    name=m["name"],
                    role="panellist",
                    affiliation=m.get("affiliation", ""),
                    sources=[f"Panellist, {p.title}"],
                )
            )
    for m in c.committee_members.all():
        out.append(
            Candidate(
                name=m.name,
                role="committee",
                designation=m.role,
                affiliation=m.affiliation,
                sources=[f"{m.committee}{': ' + m.role if m.role else ''}"],
            )
        )
    return out


def merge(cands: list[Candidate], by_key: dict[str, BadgeRole]) -> dict[str, Candidate]:
    """One entry per person; the most senior role wins and empty details are filled in."""
    people: dict[str, Candidate] = {}
    for cand in cands:
        key = person_key(cand.name)
        if not key:
            continue
        have = people.get(key)
        if not have:
            people[key] = cand
            continue
        if by_key[cand.role].order < by_key[have.role].order:
            # The new role is more senior: it leads, the old details fill the gaps.
            cand.sources = have.sources + cand.sources
            have, cand = cand, have
            people[key] = have
        else:
            have.sources += cand.sources
        for f in ("designation", "affiliation", "country", "email", "paper_id", "paper_title"):
            if not getattr(have, f) and getattr(cand, f):
                setattr(have, f, getattr(cand, f))
        have.registration = have.registration or cand.registration
    return people


def only_from_registrations(person: ConferencePerson) -> bool:
    return bool(person.sources) and all("registration" in x.lower() for x in person.sources)


@transaction.atomic
def sync(c: Conference) -> dict[str, int]:
    """Bring the conference's people list up to date. Returns counts for a message."""
    by_key = roles()
    people = merge(candidates(c), by_key)
    existing = {p.key: p for p in c.people.select_for_update()}
    added = updated = removed = 0
    for key, cand in people.items():
        person = existing.pop(key, None)
        if person and (person.is_manual or person.keep_edits):
            continue
        fields = {
            "role": by_key[cand.role],
            "name": cand.name,
            "designation": cand.designation[:250],
            "affiliation": cand.affiliation[:255],
            "country": cand.country[:100],
            "email": cand.email,
            "paper_id": cand.paper_id,
            "paper_title": cand.paper_title[:500],
            "registration": cand.registration,
            "sources": cand.sources,
        }
        if person is None:
            ConferencePerson.objects.create(conference=c, key=key, **fields)
            added += 1
            continue
        changed = [f for f, v in fields.items() if getattr(person, f) != v]
        if changed:
            for f in changed:
                setattr(person, f, fields[f])
            person.save(update_fields=[*changed, "updated_at"])
            updated += 1
    # Gone from every source (e.g. a withdrawn or deleted registration): drop. Hand-edited
    # people stay, unless they were only ever on the list through a registration: only
    # confirmed registrations belong here.
    for person in existing.values():
        if not person.is_manual and (not person.keep_edits or only_from_registrations(person)):
            person.delete()
            removed += 1
    return {"added": added, "updated": updated, "removed": removed, "total": c.people.count()}
