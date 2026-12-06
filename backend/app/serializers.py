"""Turn database rows into the JSON the frontend consumes."""
import json

from .utils import iso


def user_dict(db, row) -> dict:
    data = {
        "id": row["user_id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "role": row["role"],
        "phone": row["phone"] or "",
        "is_active": bool(row["is_active"]),
        "created_at": iso(row["created_at"]),
    }
    if row["role"] == "Student":
        s = db.execute(
            "SELECT s.student_code, s.level, s.faculty_id, f.name AS faculty "
            "FROM students s JOIN faculty f ON f.faculty_id = s.faculty_id WHERE s.user_id = ?",
            (row["user_id"],),
        ).fetchone()
        if s:
            data.update(student_code=s["student_code"], level=s["level"], faculty_id=s["faculty_id"], faculty=s["faculty"])
    elif row["role"] == "Employee":
        e = db.execute("SELECT employee_code, job_title FROM employees WHERE user_id = ?", (row["user_id"],)).fetchone()
        if e:
            data.update(employee_code=e["employee_code"], job_title=e["job_title"])
    return data


def service_dict(db, row) -> dict:
    sid = row["service_id"]
    docs = db.execute(
        "SELECT doc_id, name, is_mandatory FROM required_documents WHERE service_id = ? ORDER BY doc_id", (sid,)
    ).fetchall()
    fields = db.execute(
        "SELECT field_id, label, field_type, options, is_required FROM service_fields "
        "WHERE service_id = ? ORDER BY sort_order, field_id", (sid,)
    ).fetchall()
    return {
        "id": sid,
        "name": row["name"],
        "description": row["description"],
        "category": row["category"],
        "processing_time": row["processing_time"],
        "icon": row["icon"],
        "is_available": bool(row["is_available"]),
        "required_documents": [
            {"id": d["doc_id"], "name": d["name"], "is_mandatory": bool(d["is_mandatory"])} for d in docs
        ],
        "fields": [
            {
                "id": f["field_id"],
                "label": f["label"],
                "type": f["field_type"],
                "options": json.loads(f["options"]) if f["options"] else [],
                "required": bool(f["is_required"]),
            }
            for f in fields
        ],
    }


REQUEST_SELECT = """
SELECT r.request_id, r.reference_number, r.status, r.details, r.submitted_at, r.updated_at,
       sv.service_id, sv.name AS service_name, sv.category,
       u.user_id AS student_user_id, u.full_name AS student_name, u.email AS student_email,
       st.student_code, st.level, f.name AS faculty,
       (SELECT value FROM request_details d WHERE d.request_id = r.request_id
         AND d.label IN ('Complaint title', 'Inquiry subject') LIMIT 1) AS subject,
       (SELECT comment FROM status_updates su WHERE su.request_id = r.request_id
         ORDER BY su.update_id DESC LIMIT 1) AS last_comment
FROM requests r
JOIN services sv ON sv.service_id = r.service_id
JOIN students st ON st.user_id = r.student_id
JOIN users u ON u.user_id = st.user_id
JOIN faculty f ON f.faculty_id = st.faculty_id
"""


def request_summary(row) -> dict:
    return {
        "id": row["request_id"],
        "reference_number": row["reference_number"],
        "status": row["status"],
        "service": {"id": row["service_id"], "name": row["service_name"], "category": row["category"]},
        "student": {"id": row["student_user_id"], "name": row["student_name"], "student_code": row["student_code"]},
        "subject": row["subject"],
        "last_comment": row["last_comment"] or "",
        "submitted_at": iso(row["submitted_at"]),
        "updated_at": iso(row["updated_at"]),
    }


def request_detail(db, row) -> dict:
    rid = row["request_id"]
    data = request_summary(row)
    data["student"].update(email=row["student_email"], level=row["level"], faculty=row["faculty"])
    data["details"] = row["details"]
    data["fields"] = [
        {"label": d["label"], "value": d["value"]}
        for d in db.execute("SELECT label, value FROM request_details WHERE request_id = ? ORDER BY sort_order", (rid,))
    ]
    data["documents"] = [
        {
            "id": d["document_id"],
            "file_name": d["file_name"],
            "requirement": d["requirement_name"],
            "mime_type": d["mime_type"],
            "size": d["file_size"],
            "uploaded_at": iso(d["uploaded_at"]),
        }
        for d in db.execute("SELECT * FROM uploaded_documents WHERE request_id = ? ORDER BY document_id", (rid,))
    ]
    data["history"] = [
        {
            "old_status": h["old_status"],
            "new_status": h["new_status"],
            "comment": h["comment"] or "",
            "by": h["employee_name"],
            "at": iso(h["updated_at"]),
        }
        for h in db.execute(
            "SELECT su.*, u.full_name AS employee_name FROM status_updates su "
            "LEFT JOIN users u ON u.user_id = su.employee_id WHERE su.request_id = ? ORDER BY su.update_id",
            (rid,),
        )
    ]
    return data


def notification_dict(row) -> dict:
    return {
        "id": row["notification_id"],
        "request_id": row["request_id"],
        "title": row["title"],
        "message": row["message"],
        "is_read": bool(row["is_read"]),
        "created_at": iso(row["created_at"]),
    }
