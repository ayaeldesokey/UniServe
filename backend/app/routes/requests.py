import json
import uuid
from pathlib import Path

from flask import Blueprint, current_app, g, jsonify, request, send_from_directory

from ..db import get_db
from ..errors import ApiError
from ..files import read_upload, remove_stored, save_bytes
from ..notify import notify, notify_employees
from ..security import auth_required
from ..serializers import REQUEST_SELECT, request_detail, request_summary
from ..utils import STATUSES, TRANSITIONS, json_body, now_utc, raise_if, to_int

bp = Blueprint("requests", __name__, url_prefix="/api/requests")


@bp.get("")
@auth_required()
def list_requests():
    """Students get only their own requests; staff get all.
    Filters: status, category, q (reference / service / student / subject)."""
    where, params = [], []
    if g.user["role"] == "Student":
        where.append("r.student_id = ?")
        params.append(g.user["user_id"])
    status = request.args.get("status")
    if status:
        if status not in STATUSES:
            raise ApiError(400, "Unknown status filter.", "bad_request")
        where.append("r.status = ?")
        params.append(status)
    category = request.args.get("category")
    if category:
        where.append("sv.category = ?")
        params.append(category)
    q = (request.args.get("q") or "").strip().lower()
    if q:
        like = f"%{q}%"
        where.append(
            "(lower(r.reference_number) LIKE ? OR lower(sv.name) LIKE ? OR lower(u.full_name) LIKE ? OR lower(st.student_code) LIKE ? "
            "OR EXISTS (SELECT 1 FROM request_details d WHERE d.request_id = r.request_id AND lower(d.value) LIKE ?))"
        )
        params += [like] * 5
    sql = REQUEST_SELECT + (" WHERE " + " AND ".join(where) if where else "") + " ORDER BY r.submitted_at DESC, r.request_id DESC LIMIT 500"
    rows = get_db().execute(sql, params).fetchall()
    return jsonify({"requests": [request_summary(r) for r in rows]})


def _fetch_for_user(request_id: int):
    db = get_db()
    row = db.execute(REQUEST_SELECT + " WHERE r.request_id = ?", (request_id,)).fetchone()
    # A student asking for someone else's request gets the same 404 as for a missing one.
    if not row or (g.user["role"] == "Student" and row["student_user_id"] != g.user["user_id"]):
        raise ApiError(404, "Request not found.", "not_found")
    return db, row


@bp.get("/<int:request_id>")
@auth_required()
def get_request(request_id):
    db, row = _fetch_for_user(request_id)
    return jsonify({"request": request_detail(db, row)})


@bp.post("")
@auth_required("Student")
def create_request():
    """multipart/form-data: service_id, details, fields (JSON object),
    doc_<requiredDocId> (one file per required document), extra (optional files)."""
    db = get_db()
    cfg = current_app.config
    form = request.form
    service = db.execute("SELECT * FROM services WHERE service_id = ?", (to_int(form.get("service_id")),)).fetchone()
    if not service:
        raise ApiError(404, "Service not found.", "not_found")
    if not service["is_available"]:
        raise ApiError(409, "This service is currently unavailable.", "service_unavailable")

    errors = {}
    details = (form.get("details") or "").strip()
    if len(details) < 10:
        errors["details"] = "Please write at least 10 characters."
    elif len(details) > 3000:
        errors["details"] = "Please keep this under 3000 characters."

    try:
        submitted = json.loads(form.get("fields") or "{}")
        if not isinstance(submitted, dict):
            raise ValueError
    except ValueError:
        raise ApiError(400, "fields must be a JSON object.", "bad_request")

    values = []
    for f in db.execute("SELECT * FROM service_fields WHERE service_id = ? ORDER BY sort_order, field_id", (service["service_id"],)):
        value = str(submitted.get(f["label"], "")).strip()
        key = f"field:{f['label']}"
        if not value:
            if f["is_required"]:
                errors[key] = "This field is required."
            continue
        if len(value) > 160:
            errors[key] = "Must be at most 160 characters."
        elif f["field_type"] == "select" and value not in json.loads(f["options"] or "[]"):
            errors[key] = "Choose one of the listed options."
        values.append((f["label"], value, f["sort_order"]))

    # Files: one slot per required document (mandatory ones must be present) + optional extras
    uploads = []   # (required_doc_row | None, info)
    for rd in db.execute("SELECT * FROM required_documents WHERE service_id = ? ORDER BY doc_id", (service["service_id"],)):
        key = f"doc_{rd['doc_id']}"
        storage = request.files.get(key)
        if storage and storage.filename:
            try:
                uploads.append((rd, read_upload(storage, key)))
            except ApiError as e:
                errors.update(e.fields)
        elif rd["is_mandatory"]:
            errors[key] = f"{rd['name']} is required."
    extras = [s for s in request.files.getlist("extra") if s and s.filename]
    if len(extras) + len(uploads) > cfg["MAX_FILES_PER_REQUEST"]:
        errors["extra"] = f"You can attach at most {cfg['MAX_FILES_PER_REQUEST']} files."
    else:
        for i, s in enumerate(extras):
            try:
                uploads.append((None, read_upload(s, "extra")))
            except ApiError as e:
                errors.update(e.fields)
    raise_if(errors)

    stored = []
    try:
        for _, info in uploads:
            info["stored"] = save_bytes(info)
            stored.append(info["stored"])
        with db:
            cur = db.execute(
                "INSERT INTO requests (reference_number, student_id, service_id, details) VALUES (?, ?, ?, ?)",
                (f"TMP-{uuid.uuid4().hex}", g.user["user_id"], service["service_id"], details),
            )
            rid = cur.lastrowid
            year = now_utc()[:4]
            reference = f"US-{year}-{rid:05d}"
            db.execute("UPDATE requests SET reference_number = ? WHERE request_id = ?", (reference, rid))
            for label, value, order in values:
                db.execute("INSERT INTO request_details (request_id, label, value, sort_order) VALUES (?,?,?,?)", (rid, label, value, order))
            for rd, info in uploads:
                db.execute(
                    "INSERT INTO uploaded_documents (request_id, doc_id, requirement_name, file_name, file_path, mime_type, file_size) "
                    "VALUES (?,?,?,?,?,?,?)",
                    (rid, rd["doc_id"] if rd else None, rd["name"] if rd else "Additional document",
                     info["name"], info["stored"], info["mime"], len(info["content"])),
                )
            db.execute(
                "INSERT INTO status_updates (request_id, employee_id, old_status, new_status, comment) VALUES (?, NULL, NULL, 'Pending', 'Request submitted')",
                (rid,),
            )
            notify(db, g.user["user_id"], "Request submitted", f"{reference} · {service['name']} was submitted successfully. We'll let you know when it is reviewed.", rid)
            notify_employees(db, "New request", f"{reference} · {service['name']} from {g.user['full_name']}", rid)
    except Exception:
        remove_stored(stored)      # never leave orphan files behind
        raise
    _, row = _fetch_for_user(rid)
    return jsonify({"request": request_detail(db, row)}), 201


@bp.patch("/<int:request_id>/status")
@auth_required("Employee")
def update_status(request_id):
    """UC-07: an employee moves a request forward and may leave a comment.
    A rejection must have a reason; Approved / Rejected are final."""
    data = json_body()
    new = data.get("status")
    comment = (data.get("comment") or "").strip() if isinstance(data.get("comment"), str) else ""
    errors = {}
    if new not in STATUSES:
        errors["status"] = "Choose a valid status."
    if new == "Rejected" and not comment:
        errors["comment"] = "Please provide a reason for the rejection."
    if len(comment) > 1000:
        errors["comment"] = "Comment must be at most 1000 characters."
    raise_if(errors)

    db, row = _fetch_for_user(request_id)
    old = row["status"]
    if new not in TRANSITIONS[old]:
        if old in ("Approved", "Rejected"):
            raise ApiError(409, f"This request is already {old} and can no longer be changed.", "final_status")
        raise ApiError(409, f"A request cannot move from {old} to {new}.", "invalid_transition")
    with db:
        db.execute("UPDATE requests SET status = ?, updated_at = ? WHERE request_id = ?", (new, now_utc(), request_id))
        db.execute(
            "INSERT INTO status_updates (request_id, employee_id, old_status, new_status, comment) VALUES (?,?,?,?,?)",
            (request_id, g.user["user_id"], old, new, comment or None),
        )
        text = f"{row['reference_number']} · {row['service_name']} is now {new}."
        if comment:
            text += f" {comment}"
        notify(db, row["student_user_id"], f"Request {new}", text, request_id)
    _, fresh = _fetch_for_user(request_id)
    return jsonify({"request": request_detail(db, fresh)})


@bp.get("/<int:request_id>/documents/<int:document_id>")
@auth_required()
def download_document(request_id, document_id):
    db, _row = _fetch_for_user(request_id)      # enforces ownership / role
    doc = db.execute(
        "SELECT * FROM uploaded_documents WHERE document_id = ? AND request_id = ?", (document_id, request_id)
    ).fetchone()
    if not doc:
        raise ApiError(404, "Document not found.", "not_found")
    folder = Path(current_app.config["UPLOAD_FOLDER"])
    if not (folder / doc["file_path"]).is_file():
        raise ApiError(404, "The file is no longer available.", "not_found")
    return send_from_directory(folder, doc["file_path"], mimetype=doc["mime_type"], as_attachment=True, download_name=doc["file_name"])
