"""Uploaded SVG templates (badges, certificates): accept plain SVG documents only."""

import xml.etree.ElementTree as ET

from django.core.exceptions import ValidationError

SVG_NS = "http://www.w3.org/2000/svg"
XLINK_NS = "http://www.w3.org/1999/xlink"


def validate_svg(upload) -> None:
    """Reject anything that is not a plain SVG document (no DTDs or entities)."""
    if getattr(upload, "_committed", False):
        return
    if upload.size > 5 * 1024 * 1024:
        raise ValidationError("The SVG must be smaller than 5 MB.")
    upload.seek(0)
    data = upload.read()
    upload.seek(0)
    if b"<!DOCTYPE" in data[:4096] or b"<!ENTITY" in data:
        raise ValidationError("Save the SVG without a DOCTYPE (plain SVG).")
    try:
        root = ET.fromstring(data)
    except ET.ParseError as e:
        raise ValidationError(f"This is not a valid SVG file ({e}).") from e
    if root.tag != f"{{{SVG_NS}}}svg":
        raise ValidationError("This is not an SVG file.")
