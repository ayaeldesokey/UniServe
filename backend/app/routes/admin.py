"""User management (UC-08). Admin only."""
from flask import Blueprint, g, jsonify, request

from ..db import get_db
from ..errors import ApiError
from ..security import auth_required, hash_password
from ..serializers import user_dict
from ..utils import EMAIL_RE, check_password_strength, clean_str, json_body, raise_if, to_int

bp = Blueprint("admin", __name__, url_prefix="/api")
ROLES = ("Student", "Employee", "Admin")


@bp.get("/faculties")
@auth_required()
def faculties():
    rows = get_db().execute("SELECT faculty_id, name FROM faculty ORDER BY name").fetchall()
    return jsonify({"faculties": [{"id": r["faculty_id"], "name": r["name"]} for r in rows]})


@bp.get("/admin/users")
@auth_required("Admin")
def list_users():
    db = get_db()
    q = (request.args.get("q") or "").strip().lower()
    role = request.args.get("role")
    sql, where, params = "SELECT * FROM users", [], []
    if q:
        where.append("(lower(full_name) LIKE ? OR lower(email) LIKE ?)")
        params += [f"%{q}%"] * 2
    if role in ROLES:
        where.append("role = ?")
        params.append(role)
    if where:
        sql += " WHERE " + " AND ".join(where)
    rows = db.execute(sql + " ORDER BY role, full_name", params).fetchall()
    return jsonify({"users": [user_dict(db, r) for r in rows]})


def _validate_profile(db, role: str, data: dict, errors: dict, user_id: int | None = None) -> dict:
    out = {}
    if role == "Student":
        out["student_code"] = clean_str(data.get("student_code"), "student_code", errors, min_len=4, max_len=20)
        level = to_int(data.get("level"))
        if level is None or not 1 <= level <= 7:
            errors["level"] = "Level must be between 1 and 7."
        out["level"] = level
        out["faculty_id"] = to_int(data.get("faculty_id"))
        if not out["faculty_id"] or not db.execute("SELECT 1 FROM faculty WHERE faculty_id = ?", (out["faculty_id"],)).fetchone():
            errors["faculty_id"] = "Choose a faculty."
        if out["student_code"] and "student_code" not in errors:
            if db.execute("SELECT 1 FROM students WHERE student_code = ? AND user_id <> ?", (out["student_code"], user_id or 0)).fetchone():
                errors["student_code"] = "This student code is already used."
    elif role == "Employee":
        out["employee_code"] = clean_str(data.get("employee_code"), "employee_code", errors, min_len=3, max_len=20)
        out["job_title"] = clean_str(data.get("job_title"), "job_title", errors, min_len=2, max_len=60)
        if out["employee_code"] and "employee_code" not in errors:
            if db.execute("SELECT 1 FROM employees WHERE employee_code = ? AND user_id <> ?", (out["employee_code"], user_id or 0)).fetchone():
                errors["employee_code"] = "This employee code is already used."
    return out


@bp.post("/admin/users")
@auth_required("Admin")
def create_user():
    data = json_body()
    db = get_db()
    errors = {}
    name = clean_str(data.get("full_name"), "full_name", errors, min_len=3, max_len=80)
    email = clean_str(data.get("email"), "email", errors, max_len=120)
    if email and not EMAIL_RE.match(email):
        errors["email"] = "Enter a valid e-mail address."
    elif email and db.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
        errors["email"] = "This e-mail is already registered."
    role = data.get("role")
    if role not in ROLES:
        errors["role"] = "Choose a role."
    check_password_strength(data.get("password"), errors)
    profile = _validate_profile(db, role, data, errors) if role in ROLES else {}
    raise_if(errors)
    with db:
        cur = db.execute("INSERT INTO users (full_name, email, password_hash, role) VALUES (?,?,?,?)", (name, email, hash_password(data["password"]), role))
        uid = cur.lastrowid
        if role == "Student":
            db.execute("INSERT INTO students (user_id, student_code, level, faculty_id) VALUES (?,?,?,?)", (uid, profile["student_code"], profile["level"], profile["faculty_id"]))
        elif role == "Employee":
            db.execute("INSERT INTO employees (user_id, employee_code, job_title) VALUES (?,?,?)", (uid, profile["employee_code"], profile["job_title"]))
        else:
            db.execute("INSERT INTO admins (user_id) VALUES (?)", (uid,))
    row = db.execute("SELECT * FROM users WHERE user_id = ?", (uid,)).fetchone()
    return jsonify({"user": user_dict(db, row)}), 201


@bp.put("/admin/users/<int:user_id>")
@auth_required("Admin")
def update_user(user_id):
    """Role is fixed at creation. Name, e-mail, role details and (optionally) a new password can change."""
    data = json_body()
    db = get_db()
    row = db.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
    if not row:
        raise ApiError(404, "User not found.", "not_found")
    errors = {}
    name = clean_str(data.get("full_name"), "full_name", errors, min_len=3, max_len=80)
    email = clean_str(data.get("email"), "email", errors, max_len=120)
    if email and not EMAIL_RE.match(email):
        errors["email"] = "Enter a valid e-mail address."
    elif email and db.execute("SELECT 1 FROM users WHERE email = ? AND user_id <> ?", (email, user_id)).fetchone():
        errors["email"] = "This e-mail is already registered."
    new_password = data.get("password")
    if new_password:
        check_password_strength(new_password, errors)
    profile = _validate_profile(db, row["role"], data, errors, user_id)
    raise_if(errors)
    with db:
        db.execute("UPDATE users SET full_name = ?, email = ? WHERE user_id = ?", (name, email, user_id))
        if new_password:
            # also signs the user out everywhere
            db.execute("UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE user_id = ?", (hash_password(new_password), user_id))
        if row["role"] == "Student":
            db.execute("UPDATE students SET student_code = ?, level = ?, faculty_id = ? WHERE user_id = ?", (profile["student_code"], profile["level"], profile["faculty_id"], user_id))
        elif row["role"] == "Employee":
            db.execute("UPDATE employees SET employee_code = ?, job_title = ? WHERE user_id = ?", (profile["employee_code"], profile["job_title"], user_id))
    return jsonify({"user": user_dict(db, db.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone())})


@bp.patch("/admin/users/<int:user_id>/active")
@auth_required("Admin")
def set_active(user_id):
    data = json_body()
    if not isinstance(data.get("is_active"), bool):
        raise ApiError(422, "is_active must be true or false.", "validation_error")
    active = data["is_active"]
    db = get_db()
    row = db.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
    if not row:
        raise ApiError(404, "User not found.", "not_found")
    if not active:
        if user_id == g.user["user_id"]:
            raise ApiError(409, "You cannot deactivate your own account.", "self_deactivation")
        if row["role"] == "Admin":
            others = db.execute("SELECT COUNT(*) FROM users WHERE role = 'Admin' AND is_active = 1 AND user_id <> ?", (user_id,)).fetchone()[0]
            if others == 0:
                raise ApiError(409, "At least one active administrator is required.", "last_admin")
    with db:
        db.execute("UPDATE users SET is_active = ? WHERE user_id = ?", (1 if active else 0, user_id))
    return jsonify({"user": user_dict(db, db.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone())})
