from pathlib import Path

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.venues.validators import validate_logo

FIXTURES = Path(__file__).parent / "fixtures"


def svg(body: bytes) -> SimpleUploadedFile:
    return SimpleUploadedFile(
        "logo.svg", b'<svg xmlns="http://www.w3.org/2000/svg">' + body + b"</svg>"
    )


@pytest.mark.parametrize("name", ["bicjom-logo.svg", "bicjom-icon.svg"])
def test_real_journal_logos_are_accepted(name):
    validate_logo(SimpleUploadedFile(name, (FIXTURES / name).read_bytes()))


@pytest.mark.parametrize(
    "body",
    [
        b"<script>alert(1)</script>",
        b'<rect onload="alert(1)"/>',
        b'<a href="javascript:alert(1)"><rect/></a>',
        b'<image href="https://evil.example/x.png"/>',
        b"<foreignObject><div/></foreignObject>",
    ],
)
def test_svg_that_can_run_code_is_rejected(body):
    with pytest.raises(ValidationError):
        validate_logo(svg(body))


def test_wrong_type_is_rejected():
    with pytest.raises(ValidationError):
        validate_logo(SimpleUploadedFile("logo.png", b"not really a png"))
    with pytest.raises(ValidationError):
        validate_logo(SimpleUploadedFile("logo.gif", b"GIF89a"))


def test_logos_are_public_and_nothing_else_is(client, journal, settings, tmp_path):
    settings.MEDIA_ROOT = str(tmp_path)
    journal.logo = SimpleUploadedFile("bicjom.svg", (FIXTURES / "bicjom-logo.svg").read_bytes())
    journal.save()
    (tmp_path / "submissions").mkdir()
    (tmp_path / "submissions" / "secret.pdf").write_bytes(b"%PDF-1.4 secret")

    data = client.get("/api/v1/journals/bic-jom/").json()
    assert data["logo"].startswith("/api/media/venues/") and data["icon"] is None
    r = client.get(data["logo"])
    assert r.status_code == 200 and b"<svg" in b"".join(r.streaming_content)
    for path in ("submissions/secret.pdf", "venues/../submissions/secret.pdf"):
        assert client.get(f"/api/media/{path}").status_code == 404
