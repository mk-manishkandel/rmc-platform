"""Phone numbers: accept what people type, store one consistent international form."""

import re

from django.core.exceptions import ValidationError

NEPAL = "977"


def normalize_phone(value: str) -> str:
    """Return the number as +<country code><number>, e.g. +9779812345678.

    Numbers without a country code are taken to be Nepali ("9812345678",
    "056-597077"); numbers from elsewhere need their code ("+44 20 7946 0958").
    """
    raw = (value or "").strip()
    if not raw:
        raise ValidationError("Enter your phone number.")
    if re.search(r"[^\d\s+().\-/]", raw):
        raise ValidationError("Use digits only, with + for the country code.")
    digits = re.sub(r"\D", "", raw)
    if raw.startswith("+"):
        number = digits
    elif digits.startswith("00"):
        number = digits[2:]
    elif digits.startswith(NEPAL) and len(digits) >= 11:
        number = digits
    else:
        number = NEPAL + digits.lstrip("0")
    if not 8 <= len(number) <= 15:
        raise ValidationError("This does not look like a complete phone number.")
    if number.startswith(NEPAL) and not 8 <= len(number) - len(NEPAL) <= 10:
        raise ValidationError("A Nepali number has 10 digits (mobile) or 8–9 with the area code.")
    return "+" + number
