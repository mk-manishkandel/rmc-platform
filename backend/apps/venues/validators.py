"""Checks for files that are shown publicly on the site."""

import re
from pathlib import Path

from django.core.exceptions import ValidationError

LOGO_EXTENSIONS = {".svg", ".png", ".jpg", ".jpeg", ".webp"}
MAX_LOGO_BYTES = 2 * 1024 * 1024

# Logos are served from the site's own domain, so an SVG must not be able to run code.
_SVG_DANGER = re.compile(
    rb"<script|<foreignobject|<iframe|<embed|<object|\son[a-z]+\s*=|javascript:"
    rb"|(?:xlink:)?href\s*=\s*[\"'](?!#)|<!entity",
    re.IGNORECASE,
)


def validate_logo(upload) -> None:
    ext = Path(upload.name).suffix.lower()
    if ext not in LOGO_EXTENSIONS:
        raise ValidationError("Upload an SVG, PNG, JPEG or WebP file.")
    if upload.size > MAX_LOGO_BYTES:
        raise ValidationError("The logo must be smaller than 2 MB.")
    upload.seek(0)
    head = upload.read()
    upload.seek(0)
    if ext == ".svg":
        if b"<svg" not in head[:4096].lower():
            raise ValidationError("This file is not an SVG image.")
        if _SVG_DANGER.search(head):
            raise ValidationError(
                "This SVG contains scripts or links to other files. Export it again as a plain SVG."
            )
    elif not (
        head.startswith(b"\x89PNG")
        or head.startswith(b"\xff\xd8\xff")
        or (head[:4] == b"RIFF" and head[8:12] == b"WEBP")
    ):
        raise ValidationError("This file is not a PNG, JPEG or WebP image.")
