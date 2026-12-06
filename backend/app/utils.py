"""Small helpers shared by the routes."""
import re
from datetime import datetime, timezone

from .errors import ApiError

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
STATUSES = ("Pending", "Under Review", "Approved", "Rejected")
# Allowed status transitions. Approved / Rejected are final.
TRANSITIONS = {
    "Pending": {"Under Review", "Approved", "Rejected"},
    "Under Review": {"Approved", "Rejected"},
    "Approved": set(),
    "Rejected": set(),
}


def iso(value: str | None) -> str | None:
    """SQLite stores UTC as 'YYYY-MM-DD HH:MM:SS'; the API returns ISO-8601."""
    return value.replace(" ", "T") + "Z" if value else None


def now_utc() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def json_body() -> dict:
    from flask import request

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError(400, "A JSON object is required.", "bad_request")
    return data


def clean_str(value, field: str, errors: dict, *, min_len=0, max_len=255, required=True) -> str:
    text = value.strip() if isinstance(value, str) else ""
    if not text:
        if required:
            errors[field] = "This field is required."
        return ""
    if len(text) < min_len:
        errors[field] = f"Must be at least {min_len} characters."
    elif len(text) > max_len:
        errors[field] = f"Must be at most {max_len} characters."
    return text


def check_password_strength(password: str, errors: dict, field="password") -> None:
    if not isinstance(password, str) or len(password) < 8:
        errors[field] = "Password must be at least 8 characters."
    elif not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        errors[field] = "Password must contain letters and numbers."
    elif len(password) > 128:
        errors[field] = "Password is too long."


def to_int(value, default=None):
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def raise_if(errors: dict) -> None:
    if errors:
        raise ApiError(422, "Please correct the highlighted fields.", "validation_error", errors)
