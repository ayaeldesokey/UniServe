"""Authentication (JWT), password hashing, role-based access control and
brute-force protection for the login endpoint."""
import time
from datetime import datetime, timedelta, timezone
from functools import wraps

import jwt
from flask import current_app, g, request
from werkzeug.security import check_password_hash, generate_password_hash

from .db import get_db
from .errors import ApiError

_failed: dict[str, list[float]] = {}   # key -> timestamps of recent failures


def hash_password(password: str) -> str:
    return generate_password_hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def create_token(user) -> str:
    cfg = current_app.config
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user["user_id"]),
        "role": user["role"],
        "tv": user["token_version"],
        "iat": now,
        "exp": now + timedelta(hours=cfg["TOKEN_HOURS"]),
    }
    return jwt.encode(payload, cfg["SECRET_KEY"], algorithm="HS256")


def _load_user_from_request():
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        raise ApiError(401, "Please sign in to continue.", "unauthenticated")
    try:
        data = jwt.decode(header[7:], current_app.config["SECRET_KEY"], algorithms=["HS256"])
    except jwt.ExpiredSignatureError:
        raise ApiError(401, "Your session has expired. Please sign in again.", "token_expired")
    except jwt.PyJWTError:
        raise ApiError(401, "Invalid session. Please sign in again.", "invalid_token")
    user = get_db().execute("SELECT * FROM users WHERE user_id = ?", (data.get("sub"),)).fetchone()
    # Always re-check the database: deactivation / password change / role change
    # take effect immediately, not when the token expires.
    if user is None or not user["is_active"] or user["token_version"] != data.get("tv") or user["role"] != data.get("role"):
        raise ApiError(401, "Your account is not allowed to sign in. Please sign in again.", "invalid_token")
    return user


def auth_required(*roles: str):
    """Decorator: the caller must be signed in and (optionally) have one of `roles`."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            g.user = _load_user_from_request()
            if roles and g.user["role"] not in roles:
                raise ApiError(403, "You do not have permission to do this.", "forbidden")
            return fn(*args, **kwargs)
        return wrapper
    return decorator


# ---- login throttling ------------------------------------------------
def _key(email: str) -> str:
    return f"{(request.remote_addr or '-')}|{email.lower()}"


def check_lockout(email: str) -> None:
    cfg = current_app.config
    window = cfg["LOCKOUT_MINUTES"] * 60
    now = time.time()
    attempts = [t for t in _failed.get(_key(email), []) if now - t < window]
    _failed[_key(email)] = attempts
    if len(attempts) >= cfg["MAX_LOGIN_ATTEMPTS"]:
        raise ApiError(429, f"Too many failed attempts. Try again in {cfg['LOCKOUT_MINUTES']} minutes.", "too_many_attempts")


def register_failure(email: str) -> None:
    _failed.setdefault(_key(email), []).append(time.time())


def clear_failures(email: str) -> None:
    _failed.pop(_key(email), None)
