"""Upload checks: size, extension and real content type (from the file's first bytes)."""

import hashlib

from django.conf import settings
from django.core.exceptions import ValidationError

from .models import SubmissionFile

DOCS = {".docx", ".doc", ".odt", ".pdf"}
ALLOWED = {
    SubmissionFile.Kind.MANUSCRIPT: DOCS,
    SubmissionFile.Kind.ANONYMIZED: DOCS,
    SubmissionFile.Kind.TITLE_PAGE: DOCS,
    SubmissionFile.Kind.RESPONSE: DOCS,
    SubmissionFile.Kind.COPYRIGHT: DOCS | {".jpg", ".jpeg", ".png"},
    SubmissionFile.Kind.ETHICS: DOCS | {".jpg", ".jpeg", ".png"},
    SubmissionFile.Kind.SUPPLEMENTARY: DOCS
    | {".zip", ".xlsx", ".csv", ".txt", ".png", ".jpg", ".jpeg", ".tex"},
    SubmissionFile.Kind.OTHER: DOCS | {".zip", ".xlsx", ".csv", ".txt", ".png", ".jpg", ".jpeg"},
}
ZIP_BASED = {".docx", ".odt", ".xlsx", ".zip"}
MIME = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".doc": "application/msword",
    ".odt": "application/vnd.oasis.opendocument.text",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".zip": "application/zip",
    ".csv": "text/csv",
    ".txt": "text/plain",
    ".tex": "text/x-tex",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}


def _content_matches(ext: str, head: bytes) -> bool:
    if ext == ".pdf":
        return head.startswith(b"%PDF")
    if ext in ZIP_BASED:
        return head.startswith(b"PK\x03\x04")
    if ext == ".doc":
        return head.startswith(b"\xd0\xcf\x11\xe0")
    if ext == ".png":
        return head.startswith(b"\x89PNG")
    if ext in (".jpg", ".jpeg"):
        return head.startswith(b"\xff\xd8")
    try:  # text formats
        head.decode("utf-8")
        return b"\x00" not in head
    except UnicodeDecodeError:
        return False


def validate_upload(upload, kind: str) -> tuple[str, str]:
    """Return (sha256, mime type) or raise ValidationError."""
    name = upload.name or ""
    ext = ("." + name.rsplit(".", 1)[-1].lower()) if "." in name else ""
    allowed = ALLOWED.get(kind, set())
    if ext not in allowed:
        nice = ", ".join(sorted(e.lstrip(".").upper() for e in allowed))
        raise ValidationError(f"This file type is not accepted here. Use: {nice}.")
    limit = settings.SUBMISSION_MAX_UPLOAD_MB * 1024 * 1024
    if upload.size > limit:
        raise ValidationError(f"The file is larger than {settings.SUBMISSION_MAX_UPLOAD_MB} MB.")
    if upload.size == 0:
        raise ValidationError("The file is empty.")
    upload.seek(0)
    head = upload.read(2048)
    if not _content_matches(ext, head):
        raise ValidationError("The file's content does not match its extension.")
    upload.seek(0)
    digest = hashlib.sha256()
    for chunk in upload.chunks():
        digest.update(chunk)
    upload.seek(0)
    return digest.hexdigest(), MIME.get(ext, "application/octet-stream")
