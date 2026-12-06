from flask import Blueprint, g, jsonify

from ..db import get_db
from ..errors import ApiError
from ..security import (auth_required, check_lockout, clear_failures, create_token, hash_password,
                        register_failure, verify_password)
from ..serializers import user_dict
from ..utils import check_password_strength, clean_str, json_body, raise_if, EMAIL_RE

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

# Used to keep response time similar when the e-mail does not exist
_DUMMY_HASH = hash_password("not-a-real-password-1")


@bp.post("/login")
def login():
    data = json_body()
    email = str(data.get("email", "")).strip()
    password = str(data.get("password", ""))
    errors = {}
    if not EMAIL_RE.match(email):
        errors["email"] = "Enter a valid e-mail address."
    if not password:
        errors["password"] = "Enter your password."
    raise_if(errors)

    check_lockout(email)
    db = get_db()
    user = db.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    ok = verify_password(user["password_hash"] if user else _DUMMY_HASH, password)
    if not user or not ok:
        register_failure(email)
        raise ApiError(401, "E-mail or password is incorrect.", "invalid_credentials")
    if not user["is_active"]:
        raise ApiError(403, "This account is inactive. Please contact Student Affairs.", "account_inactive")
    clear_failures(email)
    return jsonify({"token": create_token(user), "user": user_dict(db, user)})


@bp.post("/logout")
@auth_required()
def logout():
    # Tokens are stateless; the client discards its token. Changing the
    # password invalidates every other token (token_version).
    return jsonify({"ok": True})


@bp.get("/me")
@auth_required()
def me():
    return jsonify({"user": user_dict(get_db(), g.user)})


@bp.put("/me")
@auth_required()
def update_me():
    data = json_body()
    errors = {}
    name = clean_str(data.get("full_name"), "full_name", errors, min_len=3, max_len=80)
    phone = clean_str(data.get("phone"), "phone", errors, max_len=25, required=False)
    if phone and not all(c.isdigit() or c in "+-() " for c in phone):
        errors["phone"] = "Enter a valid phone number."
    raise_if(errors)
    db = get_db()
    with db:
        db.execute("UPDATE users SET full_name = ?, phone = ? WHERE user_id = ?", (name, phone or None, g.user["user_id"]))
    row = db.execute("SELECT * FROM users WHERE user_id = ?", (g.user["user_id"],)).fetchone()
    return jsonify({"user": user_dict(db, row)})


@bp.post("/change-password")
@auth_required()
def change_password():
    data = json_body()
    errors = {}
    if not verify_password(g.user["password_hash"], str(data.get("current_password", ""))):
        errors["current_password"] = "Current password is incorrect."
    new = data.get("new_password", "")
    check_password_strength(new, errors, "new_password")
    if not errors and new == data.get("current_password"):
        errors["new_password"] = "Choose a password different from the current one."
    raise_if(errors)
    db = get_db()
    with db:
        db.execute(
            "UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE user_id = ?",
            (hash_password(new), g.user["user_id"]),
        )
    row = db.execute("SELECT * FROM users WHERE user_id = ?", (g.user["user_id"],)).fetchone()
    # Issue a fresh token so the current session stays signed in.
    return jsonify({"token": create_token(row), "user": user_dict(db, row)})

