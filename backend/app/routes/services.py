import json

from flask import Blueprint, g, jsonify, request

from ..db import get_db
from ..errors import ApiError
from ..security import auth_required
from ..serializers import service_dict
from ..utils import clean_str, json_body, now_utc, raise_if

bp = Blueprint("services", __name__, url_prefix="/api/services")
CATEGORIES = ("Document", "Inquiry", "Complaint")
ICONS = ("file", "award", "chat", "user", "book", "shield", "clock", "help")


@bp.get("")
@auth_required()
def list_services():
    """Students only ever see available services (SRS requirement 8).
    Admins can pass ?all=1 to also get the disabled ones."""
    db = get_db()
    show_all = g.user["role"] == "Admin" and request.args.get("all") == "1"
    sql = "SELECT * FROM services" + ("" if show_all else " WHERE is_available = 1") + " ORDER BY service_id"
    return jsonify({"services": [service_dict(db, r) for r in db.execute(sql)]})


@bp.get("/<int:service_id>")
@auth_required()
def get_service(service_id):
    db = get_db()
    row = db.execute("SELECT * FROM services WHERE service_id = ?", (service_id,)).fetchone()
    if not row or (not row["is_available"] and g.user["role"] != "Admin"):
        raise ApiError(404, "Service not found.", "not_found")
    return jsonify({"service": service_dict(db, row)})


def _validate(data: dict) -> dict:
    errors = {}
    out = {
        "name": clean_str(data.get("name"), "name", errors, min_len=3, max_len=80),
        "description": clean_str(data.get("description"), "description", errors, min_len=10, max_len=300),
        "processing_time": clean_str(data.get("processing_time"), "processing_time", errors, max_len=40),
        "category": data.get("category", "Document"),
        "icon": data.get("icon", "file"),
        "is_available": 1 if data.get("is_available", True) else 0,
    }
    if out["category"] not in CATEGORIES:
        errors["category"] = "Invalid category."
    if out["icon"] not in ICONS:
        errors["icon"] = "Invalid icon."

    docs, seen = [], set()
    for d in data.get("required_documents") or []:
        name = str(d.get("name", "")).strip()
        if not name:
            continue
        if len(name) > 80 or name.lower() in seen:
            errors["required_documents"] = "Document names must be unique and at most 80 characters."
            break
        seen.add(name.lower())
        docs.append({"id": d.get("id"), "name": name, "is_mandatory": 1 if d.get("is_mandatory", True) else 0})
    out["required_documents"] = docs

    fields, seen = [], set()
    for i, f in enumerate(data.get("fields") or []):
        label = str(f.get("label", "")).strip()
        if not label:
            continue
        ftype = f.get("type", "text")
        options = [str(o).strip() for o in (f.get("options") or []) if str(o).strip()]
        if len(label) > 60 or label.lower() in seen or ftype not in ("text", "select") or (ftype == "select" and len(options) < 2):
            errors["fields"] = "Each field needs a unique label; select fields need at least two options."
            break
        seen.add(label.lower())
        fields.append({"label": label, "type": ftype, "options": options if ftype == "select" else [],
                       "required": 1 if f.get("required", True) else 0, "sort_order": i})
    out["fields"] = fields
    raise_if(errors)
    return out


def _save_children(db, service_id: int, data: dict) -> None:
    # Required documents: update by id, insert new, delete the removed ones
    existing = {r["doc_id"]: r["name"].lower() for r in db.execute("SELECT doc_id, name FROM required_documents WHERE service_id = ?", (service_id,))}
    by_name = {name: doc_id for doc_id, name in existing.items()}
    keep, to_insert = [], []
    for d in data["required_documents"]:
        doc_id = d["id"] if d["id"] in existing else by_name.get(d["name"].lower())
        if doc_id is not None and doc_id not in keep:
            db.execute("UPDATE required_documents SET name = ?, is_mandatory = ? WHERE doc_id = ?", (d["name"], d["is_mandatory"], doc_id))
            keep.append(doc_id)
        else:
            to_insert.append(d)
    for doc_id in set(existing) - set(keep):          # removed by the admin
        db.execute("DELETE FROM required_documents WHERE doc_id = ?", (doc_id,))
    for d in to_insert:
        db.execute("INSERT INTO required_documents (service_id, name, is_mandatory) VALUES (?, ?, ?)", (service_id, d["name"], d["is_mandatory"]))
    # Form fields are replaced as a whole (old requests keep their own snapshot)
    db.execute("DELETE FROM service_fields WHERE service_id = ?", (service_id,))
    for f in data["fields"]:
        db.execute(
            "INSERT INTO service_fields (service_id, label, field_type, options, is_required, sort_order) VALUES (?,?,?,?,?,?)",
            (service_id, f["label"], f["type"], json.dumps(f["options"]) if f["options"] else None, f["required"], f["sort_order"]),
        )


@bp.post("")
@auth_required("Admin")
def create_service():
    data = _validate(json_body())
    db = get_db()
    if db.execute("SELECT 1 FROM services WHERE name = ? COLLATE NOCASE", (data["name"],)).fetchone():
        raise ApiError(422, "A service with this name already exists.", "validation_error", {"name": "A service with this name already exists."})
    with db:
        cur = db.execute(
            "INSERT INTO services (name, description, category, processing_time, icon, is_available, managed_by) VALUES (?,?,?,?,?,?,?)",
            (data["name"], data["description"], data["category"], data["processing_time"], data["icon"], data["is_available"], g.user["user_id"]),
        )
        _save_children(db, cur.lastrowid, data)
    row = db.execute("SELECT * FROM services WHERE service_id = ?", (cur.lastrowid,)).fetchone()
    return jsonify({"service": service_dict(db, row)}), 201


@bp.put("/<int:service_id>")
@auth_required("Admin")
def update_service(service_id):
    db = get_db()
    if not db.execute("SELECT 1 FROM services WHERE service_id = ?", (service_id,)).fetchone():
        raise ApiError(404, "Service not found.", "not_found")
    data = _validate(json_body())
    if db.execute("SELECT 1 FROM services WHERE name = ? COLLATE NOCASE AND service_id <> ?", (data["name"], service_id)).fetchone():
        raise ApiError(422, "A service with this name already exists.", "validation_error", {"name": "A service with this name already exists."})
    with db:
        db.execute(
            "UPDATE services SET name=?, description=?, category=?, processing_time=?, icon=?, is_available=?, "
            "managed_by=?, updated_at=? WHERE service_id=?",
            (data["name"], data["description"], data["category"], data["processing_time"], data["icon"],
             data["is_available"], g.user["user_id"], now_utc(), service_id),
        )
        _save_children(db, service_id, data)
    row = db.execute("SELECT * FROM services WHERE service_id = ?", (service_id,)).fetchone()
    return jsonify({"service": service_dict(db, row)})


@bp.patch("/<int:service_id>/availability")
@auth_required("Admin")
def set_availability(service_id):
    data = json_body()
    if not isinstance(data.get("is_available"), bool):
        raise ApiError(422, "is_available must be true or false.", "validation_error")
    db = get_db()
    with db:
        cur = db.execute(
            "UPDATE services SET is_available = ?, managed_by = ?, updated_at = ? WHERE service_id = ?",
            (1 if data["is_available"] else 0, g.user["user_id"], now_utc(), service_id),
        )
    if cur.rowcount == 0:
        raise ApiError(404, "Service not found.", "not_found")
    row = db.execute("SELECT * FROM services WHERE service_id = ?", (service_id,)).fetchone()
    return jsonify({"service": service_dict(db, row)})
