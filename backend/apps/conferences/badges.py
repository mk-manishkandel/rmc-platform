"""Badges from SVG templates: fill in each person's details and lay out foldable A6 badges,
front and back side by side on one card, two cards to an A4 page (printed single-sided).

Templates use {{placeholders}} in text and attributes (see static/conferences/badge-front.svg).
An element with id="qr" becomes a QR code of the same size. Text that would run wider than
its data-max-width (or, by default, the page) is made smaller to fit.
"""

import functools
import re
import subprocess
import xml.etree.ElementTree as ET
from io import BytesIO
from pathlib import Path

import cairosvg
import qrcode
from django.conf import settings
from PIL import ImageFont
from pypdf import PageObject, PdfReader, PdfWriter, Transformation

from .models import Conference, ConferencePerson, split_title
from .svgfiles import SVG_NS, XLINK_NS

for prefix, uri in {
    "": SVG_NS,
    "xlink": XLINK_NS,
    "inkscape": "http://www.inkscape.org/namespaces/inkscape",
    "sodipodi": "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd",
}.items():
    ET.register_namespace(prefix, uri)

DEFAULTS = Path(__file__).parent / "static" / "conferences"
PLACEHOLDER = re.compile(r"\{\{\s*([a-z_]+)\s*\}\}")
# Text holding these is shrunk to fit even without data-max-width.
FIT_BY_DEFAULT = {
    "name", "full_name", "title", "role", "designation", "affiliation", "paper_title",
    "conference_name", "edition", "venue", "theme", "dates",
}  # fmt: skip
A4_PORTRAIT = (595.28, 841.89)  # points


# --- Templates ---------------------------------------------------------------


def template_text(field, default_name: str) -> str:
    if field:
        with field.open("rb") as fh:
            return fh.read().decode("utf-8")
    return (DEFAULTS / default_name).read_text("utf-8")


# --- Filling in --------------------------------------------------------------


def context(person: ConferencePerson) -> dict[str, str]:
    c = person.conference
    designation = "" if person.designation == person.affiliation else person.designation
    host = settings.SITE_URL.split("//")[-1].rstrip("/")
    title, plain = split_title(person.name)
    reg = person.registration
    session = reg.session if reg and reg.status == "confirmed" else None
    return {
        "name": plain,
        "title": title,
        "full_name": person.name,
        "role": person.role.name.upper(),
        "role_name": person.role.name,
        "role_colour": person.role.colour,
        "designation": designation,
        "affiliation": person.affiliation,
        "country": person.country,
        "email": person.email,
        "paper_id": person.paper_id,
        "paper_label": f"Paper {person.paper_id}" if person.paper_id else "",
        "paper_title": person.paper_title,
        "code": person.code,
        "conference": c.short,
        "conference_name": c.name,
        "edition": c.edition,
        "dates": c.dates,
        "venue": c.venue,
        "theme": c.theme,
        "website": f"{host}/conferences/{c.slug}",
        # From the registration's session, when the person presents a scheduled paper.
        "session": f"Session {session.number}" if session else "",
        "session_title": session.title if session else "",
        "session_when": session.when if session else "",
        "session_room": session.room if session else "",
    }


def _number(value: str | None, default: float = 0.0) -> float:
    m = re.match(r"\s*(-?[\d.]+)", value or "")
    return float(m.group(1)) if m else default


def _font_size(el: ET.Element, parents: dict) -> float:
    node = el
    while node is not None:
        style = node.get("style", "")
        m = re.search(r"font-size\s*:\s*([\d.]+)", style)
        if m:
            return float(m.group(1))
        if node.get("font-size"):
            return _number(node.get("font-size"), 16)
        node = parents.get(node)
    return 16.0


@functools.cache
def _font_file(family: str, bold: bool) -> str | None:
    """The font file fontconfig (and so cairo) picks for this family and weight."""
    try:
        out = subprocess.run(
            ["fc-match", "-f", "%{file}", f"{family}:{'bold' if bold else 'regular'}"],
            capture_output=True, text=True, timeout=5, check=True,
        )  # fmt: skip
    except (OSError, subprocess.SubprocessError):
        return None
    return out.stdout.strip() or None


@functools.cache
def _font(family: str, bold: bool):
    path = _font_file(family, bold)
    if not path:
        return None
    try:
        return ImageFont.truetype(path, 100)
    except OSError:
        return None


def _style(el: ET.Element, parents: dict, name: str) -> str:
    """An inherited presentation attribute or style property."""
    node = el
    while node is not None:
        m = re.search(rf"(?:^|;)\s*{name}\s*:\s*([^;]+)", node.get("style", ""))
        if m:
            return m.group(1).strip()
        if node.get(name):
            return node.get(name)
        node = parents.get(node)
    return ""


def _measure(el: ET.Element, parents: dict):
    """A function giving the width of a string in this element's font."""
    family = _style(el, parents, "font-family").split(",")[0].strip().strip("'\"") or "sans-serif"
    weight = _style(el, parents, "font-weight")
    bold = weight == "bold" or (weight.isdigit() and int(weight) >= 600)
    font = _font(family, bold)

    def width(text: str, size: float, spacing: float = 0.0) -> float:
        if font is None:
            return _text_width(text, size, spacing)
        return font.getlength(text) / 100 * size + spacing * len(text)

    return width


def _text_width(text: str, size: float, spacing: float = 0.0) -> float:
    """A rough width for sans-serif text, when no font file can be found."""
    w = 0.0
    for ch in text:
        if ch == " ":
            w += 0.28
        elif ch.isupper():
            w += 0.68
        elif ch.isdigit():
            w += 0.56
        elif ch in "il.,'|!:;":
            w += 0.26
        elif ch in "mwMW":
            w += 0.82
        else:
            w += 0.53
    return w * size + spacing * len(text)


def _set_size(el: ET.Element, size: float) -> None:
    style = re.sub(r"font-size\s*:\s*[^;]+;?", "", el.get("style", "")).strip()
    el.set("style", f"{style};font-size:{size:.2f}px".lstrip(";"))
    el.set("font-size", f"{size:.2f}")


def _wrap(el: ET.Element, size: float, spacing: float, lines: int, measure) -> float:
    """Break the text into up to `lines` lines of similar width; return the widest."""
    words = el.text.split()
    # Fill lines by width, aiming at an equal share of the total.
    target = measure(" ".join(words), size, spacing) / lines
    out: list[list[str]] = [[]]
    for w in words:
        trial = " ".join([*out[-1], w])
        if out[-1] and measure(trial, size, spacing) > target * 1.08 and len(out) < lines:
            out.append([w])
        else:
            out[-1].append(w)
    x = el.get("x", "0")
    el.text = None
    for i, line in enumerate(out):
        t = ET.SubElement(el, f"{{{SVG_NS}}}tspan")
        t.set("x", x)
        if i:
            t.set("dy", f"{size * 1.15:.2f}")
        t.text = " ".join(line)
    return max(measure(" ".join(line), size, spacing) for line in out)


def _break_lines(
    el: ET.Element, sep: str, size: float, spacing: float, lines: int, measure
) -> float:
    """Put each `sep`-separated part on its own line (dropping the separator)."""
    parts = [p.strip() for p in el.text.split(sep) if p.strip()]
    if len(parts) > lines:
        parts = parts[: lines - 1] + [f"{sep} ".join(parts[lines - 1 :])]
    x = el.get("x", "0")
    el.text = None
    for i, part in enumerate(parts):
        t = ET.SubElement(el, f"{{{SVG_NS}}}tspan")
        t.set("x", x)
        if i:
            t.set("dy", f"{size * 1.2:.2f}")
        t.text = part
    return max(measure(p, size, spacing) for p in parts)


def _qr(el: ET.Element, text: str) -> ET.Element:
    x, y = _number(el.get("x")), _number(el.get("y"))
    w, h = _number(el.get("width"), 30), _number(el.get("height"), 30)
    qr = qrcode.QRCode(border=0, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(text)
    qr.make(fit=True)
    matrix = qr.get_matrix()
    n = len(matrix)
    side = min(w, h)
    cell = side / n
    ox, oy = x + (w - side) / 2, y + (h - side) / 2
    d = "".join(
        f"M{ox + c * cell:.3f} {oy + r * cell:.3f}h{cell:.3f}v{cell:.3f}h-{cell:.3f}z"
        for r, row in enumerate(matrix)
        for c, dark in enumerate(row)
        if dark
    )
    g = ET.Element(f"{{{SVG_NS}}}g")
    if el.get("transform"):
        g.set("transform", el.get("transform"))
    bg = ET.SubElement(g, f"{{{SVG_NS}}}rect")
    for k, v in {"x": x, "y": y, "width": w, "height": h}.items():
        bg.set(k, f"{v:.3f}")
    bg.set("fill", "#ffffff")
    path = ET.SubElement(g, f"{{{SVG_NS}}}path")
    path.set("d", d)
    path.set("fill", "#000000")
    return g


def fill(svg: str, ctx: dict[str, str], qr_text: str = "") -> bytes:
    root = ET.fromstring(svg.encode("utf-8"))
    view = root.get("viewBox", "").replace(",", " ").split()
    page_w = float(view[2]) if len(view) == 4 else _number(root.get("width"), 500)
    parents = {child: parent for parent in root.iter() for child in parent}

    def sub(text: str) -> str:
        return PLACEHOLDER.sub(lambda m: ctx.get(m.group(1), m.group(0)), text)

    for el in list(root.iter()):
        tag = el.tag.split("}")[-1]
        # No outside files: only embedded (data:) images and internal references.
        for attr in ("href", f"{{{XLINK_NS}}}href"):
            ref = el.get(attr)
            if ref and not (ref.startswith("data:") or ref.startswith("#")):
                del el.attrib[attr]
        for k, v in list(el.attrib.items()):
            if "{{" in v:
                el.set(k, sub(v))
        if tag == "text":
            raw = "".join(el.itertext())
            keys = set(PLACEHOLDER.findall(raw))
            for node in el.iter():
                if node.text:
                    node.text = sub(node.text)
                if node is not el and node.tail:
                    node.tail = sub(node.tail)
            limit = _number(el.get("data-max-width"), 0)
            if not limit and keys & FIT_BY_DEFAULT:
                x = _number(el.get("x"), 0)
                limit = page_w * 0.9 if el.get("text-anchor") == "middle" else page_w * 0.95 - x
            if limit:
                size = _font_size(el, parents)
                spacing = _number(el.get("letter-spacing"), 0)
                measure = _measure(el, parents)
                width = measure("".join(el.itertext()), size, spacing)
                lines = int(_number(el.get("data-max-lines"), 1))
                sep = el.get("data-line-break")
                if sep and len(el) == 0 and el.text and sep in el.text:
                    # One line per part, e.g. "Dean, Faculty of Management, Pokhara
                    # University" on three lines; extra parts share the last line.
                    width = _break_lines(el, sep, size, spacing, max(lines, 1), measure)
                # Wrap only when shrinking a little would not do.
                elif width > limit / 0.85 and lines >= 2 and len(el) == 0 and el.text:
                    width = _wrap(el, size, spacing, lines, measure)
                    # Wrapped text is set a little smaller so the lines stay in their space.
                    wrapped = _number(el.get("data-wrap-scale"), 1)
                    if wrapped != 1 and len(el):
                        _set_size(el, size * wrapped)
                        for t in el[1:]:
                            t.set("dy", f"{size * wrapped * 1.15:.2f}")
                        width *= wrapped
                        size *= wrapped
                if width > limit:
                    new = max(size * limit / width, size * 0.4)
                    _set_size(el, new)
                    for t in el.iter():
                        if t is not el and (
                            t.get("font-size") or "font-size" in t.get("style", "")
                        ):
                            _set_size(t, _font_size(t, parents) * new / size)
        if el.get("id") == "qr" and qr_text and el in parents:
            parent = parents[el]
            parent.insert(list(parent).index(el), _qr(el, qr_text))
            parent.remove(el)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def to_pdf(svg_bytes: bytes) -> bytes:
    return cairosvg.svg2pdf(bytestring=svg_bytes, unsafe=False)


# --- Layout ------------------------------------------------------------------
#
# A4 portrait holds two badges, one above the other. Each badge is an A6 front (left) and
# an A6 back (right) side by side, sharing a fold line down the middle of the page: cut
# the page across the middle, fold each card like a greeting card, and the back sits
# behind the front, the right way up. Printed single-sided. The outer edges keep a small
# margin because most printers cannot print to the edge of the paper. The two cards meet
# at the middle of the page, so one cut across separates them.

MM = 72 / 25.4
MARGIN = 5 * MM  # at the left and right edges of the page


def _guides(boxes: list[tuple[float, float, float, float]]) -> PageObject:
    """Cut marks at the corners of each card and tick marks at the fold."""
    w, h = A4_PORTRAIT
    tick = 3 * MM
    lines = []
    for x0, y0, x1, y1 in boxes:  # SVG coordinates, origin top left
        for y in (y0, y1):
            lines.append((x0 - tick - 1, y, x0 - 1, y))
            lines.append((x1 + 1, y, x1 + tick + 1, y))
        mid = w / 2
        lines.append((mid, y0 - tick - 1, mid, y0 - 1))
        lines.append((mid, y1 + 1, mid, y1 + tick + 1))
    body = "".join(
        f'<line x1="{a:.2f}" y1="{b:.2f}" x2="{c:.2f}" y2="{d:.2f}"/>' for a, b, c, d in lines
    )
    svg = (
        f'<svg xmlns="{SVG_NS}" width="{w}pt" height="{h}pt" viewBox="0 0 {w} {h}">'
        f'<g stroke="#9ca3af" stroke-width="0.5">{body}</g></svg>'
    )
    return PdfReader(BytesIO(to_pdf(svg.encode()))).pages[0]


def _sheet(cards: list[tuple[bytes, bytes] | None]) -> PageObject:
    w, h = A4_PORTRAIT
    page = PageObject.create_blank_page(width=w, height=h)
    panel_w, row_h = w / 2 - MARGIN, h / 2 - MARGIN
    boxes = []
    for i, card in enumerate(cards):
        if card is None:
            continue
        front, back = (PdfReader(BytesIO(pdf)).pages[0] for pdf in card)
        sw, sh = float(front.mediabox.width), float(front.mediabox.height)
        scale = min(panel_w / sw, row_h / sh)
        bw, bh = sw * scale, sh * scale
        # Both cards meet at the middle of the page, so one cut separates them.
        bottom = h / 2 if i == 0 else h / 2 - bh  # PDF origin is bottom left
        # Front: its right edge on the fold.
        page.merge_transformed_page(
            front, Transformation().scale(scale).translate(w / 2 - bw, bottom)
        )
        # Back: its left edge on the fold.
        bsw, bsh = float(back.mediabox.width), float(back.mediabox.height)
        bscale = min(panel_w / bsw, row_h / bsh)
        page.merge_transformed_page(
            back,
            Transformation()
            .scale(bscale)
            .translate(w / 2, h / 2 if i == 0 else h / 2 - bsh * bscale),
        )
        top = h - bottom - bh
        boxes.append((w / 2 - bw, top, w / 2 + bsw * bscale, top + bh))
    page.merge_page(_guides(boxes))
    return page


def sample_people(conference: Conference) -> list[ConferencePerson]:
    """Two people to preview a design with: from the list, or made up."""
    from .models import BadgeRole

    real = list(conference.people.select_related("role", "registration")[:2])
    if len(real) == 2:
        return real
    role = BadgeRole.objects.order_by("order").first() or BadgeRole(name="Guest", colour="#b91c1c")
    sample = ConferencePerson(
        conference=conference,
        role=role,
        name="Prof. Dr. Firstname Lastname",
        designation="Vice Chancellor",
        affiliation="University of Somewhere, Kathmandu",
        country="Nepal",
        paper_id="IA-01",
        paper_title="A sample paper title for the preview",
    )
    return (real + [sample, sample])[:2]


def badges_pdf(conference: Conference, people: list[ConferencePerson]) -> bytes:
    """Foldable A6 badges, two cards (front + back side by side) per A4 page, single-sided."""
    front = template_text(conference.badge_front, "badge-front.svg")
    back = template_text(conference.badge_back, "badge-back.svg")
    cache: dict[bytes, bytes] = {}

    def render(svg: str, person: ConferencePerson) -> bytes:
        filled = fill(svg, context(person), qr_text=person.code)
        if filled not in cache:
            cache[filled] = to_pdf(filled)
        return cache[filled]

    out = PdfWriter()
    for i in range(0, len(people), 2):
        pair = people[i : i + 2]
        cards = [(render(front, p), render(back, p)) for p in pair]
        out.add_page(_sheet(cards + [None] * (2 - len(cards))))
    buf = BytesIO()
    out.write(buf)
    return buf.getvalue()
