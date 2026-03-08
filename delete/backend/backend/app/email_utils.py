"""Email address cleaning + validation pipeline."""
from __future__ import annotations

import re

from email_validator import EmailNotValidError, validate_email


def parse_recipients(raw: str) -> tuple[list[str], list[str]]:
    """
    Parse a comma/newline/semicolon delimited string of email addresses.

    Returns:
        (valid_emails, invalid_entries)

    Steps:
        1. Split on comma, newline, semicolon
        2. Strip whitespace from each entry
        3. Remove blank entries
        4. Lowercase and deduplicate (preserving order)
        5. Validate each with RFC-compliant email-validator
    """
    separators_re = re.compile(r"[,\n;]+")
    raw_entries = separators_re.split(raw)

    seen: set[str] = set()
    valid: list[str] = []
    invalid: list[str] = []

    for entry in raw_entries:
        stripped = entry.strip()
        if not stripped:
            continue

        normalized = stripped.lower()
        if normalized in seen:
            continue
        seen.add(normalized)

        try:
            validated = validate_email(stripped, check_deliverability=False)
            valid.append(validated.normalized)
        except EmailNotValidError:
            invalid.append(stripped)

    return valid, invalid


def is_valid_email(email: str) -> bool:
    """Quick single-email RFC validation check."""
    try:
        validate_email(email, check_deliverability=False)
        return True
    except EmailNotValidError:
        return False


def sanitize_header_value(value: str) -> str:
    """
    Prevent email header injection by removing CR/LF characters.
    Always apply to user-supplied values placed in email headers.
    """
    return re.sub(r"[\r\n\t]", " ", value).strip()
