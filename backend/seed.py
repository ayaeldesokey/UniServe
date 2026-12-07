"""Create (or reset) the database and fill it with demo data.

    python seed.py            # recreate instance/uniserve.db with demo data
    python seed.py --empty    # only create the empty schema + one admin account

Users are loaded from backend/data/students.csv, employees.csv and admins.csv
(each row has its own password, which is hashed before it is stored).
"""
import csv
import argparse
import json
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.config import Config
from app.db import init_db
from app.security import hash_password

DATA_DIR = Path(__file__).resolve().parent / "data"


def read_csv(name):
    with open(DATA_DIR / name, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def pdf_bytes(title: str) -> bytes:
    """A tiny but valid one-page PDF, used for the demo attachments."""
    text = title.replace("(", "").replace(")", "")
    stream = f"BT /F1 20 Tf 60 740 Td ({text}) Tj ET"
    objs = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(stream)} >>\nstream\n{stream}\nendstream",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out, offsets = b"%PDF-1.4\n", []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += f"{i} 0 obj\n{o}\nendobj\n".encode()
    xref = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
    for off in offsets:
        out += f"{off:010d} 00000 n \n".encode()
    out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()
    return out


def ts(days_ago: float, hour: int = 10) -> str:
    d = datetime.now(timezone.utc) - timedelta(days=days_ago)
    return d.replace(hour=hour, minute=15, second=0, microsecond=0).strftime("%Y-%m-%d %H:%M:%S")


SERVICES = [
    dict(name="Statement of Student Status", category="Document", icon="file", time="2–3 business days",
         description="An official statement confirming your current academic standing.",
         docs=[("Student ID", 1)],
         fields=[("Recipient / organization", "text", []), ("Document language", "select", ["English", "Arabic"])]),
    dict(name="Enrollment Certificate", category="Document", icon="award", time="1–2 business days",
         description="Verify your enrollment for scholarships, visas, and more.",
         docs=[("Student ID", 1)],
         fields=[("Academic term", "select", ["Fall 2026", "Spring 2027", "Summer 2027"]), ("Recipient / organization", "text", [])]),
    dict(name="Student Inquiry", category="Inquiry", icon="chat", time="1 business day",
         description="Have a question? Our student affairs team is here to help.",
         docs=[],
         fields=[("Inquiry subject", "text", []), ("Category", "select", ["Registration", "Academic calendar", "Financial support", "Other"])]),
    dict(name="Student ID Replacement", category="Document", icon="user", time="3–5 business days",
         description="Replace a lost or damaged ID card and get back to campus life.",
         docs=[("Government-issued photo ID", 1), ("Police report (stolen cards only)", 0)],
         fields=[("Replacement reason", "select", ["Lost card", "Damaged card", "Stolen card"])]),
    dict(name="Academic Transcript", category="Document", icon="book", time="3–5 business days",
         description="Request an official record of your courses, grades, and academic achievements.",
         docs=[("Student ID", 1)],
         fields=[("Transcript type", "select", ["Complete academic record", "Current academic year"]),
                 ("Number of copies", "select", ["1", "2", "3"]),
                 ("Delivery method", "select", ["Collect from office", "Digital copy"])]),
    dict(name="Submit a Complaint", category="Complaint", icon="shield", time="2–3 business days",
         description="Share a concern with Student Affairs and follow its resolution.",
         docs=[],
         fields=[("Complaint title", "text", []), ("Category", "select", ["Campus facilities", "Academic services", "Staff conduct", "Other"])]),
]


def seed(empty: bool = False) -> None:
    db_path = Path(Config.DATABASE)
    for suffix in ("", "-wal", "-shm"):
        Path(str(db_path) + suffix).unlink(missing_ok=True)
    upload_dir = Path(Config.UPLOAD_FOLDER)
    upload_dir.mkdir(parents=True, exist_ok=True)
    for f in upload_dir.iterdir():
        if f.is_file():
            f.unlink()

    db = init_db(str(db_path))
    students_csv, employees_csv, admins_csv = read_csv("students.csv"), read_csv("employees.csv"), read_csv("admins.csv")
    faculties = sorted({r["faculty"] for r in students_csv} | {"Medicine", "Arts & Humanities", "Law"})
    for name in faculties:
        db.execute("INSERT INTO faculty (name) VALUES (?)", (name,))
    fac = {r["name"]: r["faculty_id"] for r in db.execute("SELECT * FROM faculty")}

    def add_user(row, role, phone=None):
        cur = db.execute("INSERT INTO users (full_name, email, password_hash, role, phone, is_active, created_at) VALUES (?,?,?,?,?,?,?)",
                         (row["full_name"], row["email"], hash_password(row["password"]), role, phone, int(row.get("active", 1)), ts(60)))
        return cur.lastrowid

    admin_ids = []
    for row in admins_csv:
        uid = add_user(row, "Admin")
        db.execute("INSERT INTO admins (user_id) VALUES (?)", (uid,))
        admin_ids.append(uid)
    admin_id = admin_ids[0]
    if empty:
        db.commit()
        print(f"Empty database created. Admin: {admins_csv[0]['email']}")
        db.close()
        return

    employee_ids = []
    for row in employees_csv:
        uid = add_user(row, "Employee", "+20 100 000 0000")
        db.execute("INSERT INTO employees VALUES (?,?,?)", (uid, row["employee_code"], row["job_title"]))
        employee_ids.append(uid)
    emp_id = employee_ids[0]
    students = {}
    for i, row in enumerate(students_csv):
        uid = add_user(row, "Student", f"+20 100 000 01{i:02d}")
        db.execute("INSERT INTO students VALUES (?,?,?,?)", (uid, row["student_code"], int(row["level"]), fac[row["faculty"]]))
        students[row["full_name"]] = uid

    svc = {}
    for s in SERVICES:
        cur = db.execute(
            "INSERT INTO services (name, description, category, processing_time, icon, managed_by) VALUES (?,?,?,?,?,?)",
            (s["name"], s["description"], s["category"], s["time"], s["icon"], admin_id))
        sid = svc[s["name"]] = {"id": cur.lastrowid, "docs": {}}
        for n, mandatory in s["docs"]:
            c = db.execute("INSERT INTO required_documents (service_id, name, is_mandatory) VALUES (?,?,?)", (sid["id"], n, mandatory))
            sid["docs"][n] = c.lastrowid
        for i, (label, ftype, options) in enumerate(s["fields"]):
            db.execute("INSERT INTO service_fields (service_id, label, field_type, options, sort_order) VALUES (?,?,?,?,?)",
                       (sid["id"], label, ftype, json.dumps(options) if options else None, i))

    def add_request(student, service, days_ago, details, fields, files, history):
        """history: [(new_status, comment, days_ago)] applied in order by the employee."""
        sv = svc[service]
        cur = db.execute(
            "INSERT INTO requests (reference_number, student_id, service_id, details, submitted_at, updated_at) VALUES (?,?,?,?,?,?)",
            (f"TMP-{uuid.uuid4().hex}", students[student], sv["id"], details, ts(days_ago), ts(days_ago)))
        rid = cur.lastrowid
        ref = f"US-{datetime.now(timezone.utc).year}-{rid:05d}"
        db.execute("UPDATE requests SET reference_number = ? WHERE request_id = ?", (ref, rid))
        for i, (k, v) in enumerate(fields.items()):
            db.execute("INSERT INTO request_details VALUES (?,?,?,?)", (rid, k, v, i))
        for req_name, file_name in files:
            stored = uuid.uuid4().hex + ".pdf"
            data = pdf_bytes(f"{file_name} - demo document")
            (Path(Config.UPLOAD_FOLDER) / stored).write_bytes(data)
            db.execute(
                "INSERT INTO uploaded_documents (request_id, doc_id, requirement_name, file_name, file_path, mime_type, file_size, uploaded_at) VALUES (?,?,?,?,?,?,?,?)",
                (rid, sv["docs"].get(req_name), req_name, file_name, stored, "application/pdf", len(data), ts(days_ago)))
        db.execute("INSERT INTO status_updates (request_id, employee_id, old_status, new_status, comment, updated_at) VALUES (?,NULL,NULL,'Pending','Request submitted',?)", (rid, ts(days_ago)))
        db.execute("INSERT INTO notifications (user_id, request_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,?)",
                   (students[student], rid, "Request submitted", f"{ref} · {service} was submitted successfully.", 1, ts(days_ago)))
        old = "Pending"
        for new, comment, d in history:
            db.execute("INSERT INTO status_updates (request_id, employee_id, old_status, new_status, comment, updated_at) VALUES (?,?,?,?,?,?)",
                       (rid, emp_id, old, new, comment, ts(d, 14)))
            db.execute("UPDATE requests SET status = ?, updated_at = ? WHERE request_id = ?", (new, ts(d, 14), rid))
            msg = f"{ref} · {service} is now {new}." + (f" {comment}" if comment else "")
            db.execute("INSERT INTO notifications (user_id, request_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,?)",
                       (students[student], rid, f"Request {new}", msg, 0 if d < 3 else 1, ts(d, 14)))
            old = new
        if not history:
            for e in [emp_id]:
                db.execute("INSERT INTO notifications (user_id, request_id, title, message, is_read, created_at) VALUES (?,?,?,?,?,?)",
                           (e, rid, "New request", f"{ref} · {service} from {student}", 0, ts(days_ago)))

    add_request("Alex Johnson", "Statement of Student Status", 30, "Bank application",
                {"Recipient / organization": "National Bank", "Document language": "English"}, [], [("Rejected", "Please resubmit your request with a legible copy of your student ID.", 28)])
    add_request("Alex Johnson", "Enrollment Certificate", 24, "Visa application",
                {"Academic term": "Fall 2026", "Recipient / organization": "Embassy"}, [("Student ID", "Student ID.pdf")],
                [("Under Review", "Documents received.", 23), ("Approved", "Your certificate is ready for collection.", 22)])
    add_request("Alex Johnson", "Statement of Student Status", 16, "Scholarship application",
                {"Recipient / organization": "Merit Scholarship Fund", "Document language": "English"}, [("Student ID", "Student ID.pdf")],
                [("Under Review", "", 15), ("Approved", "Your request has been approved. Please visit the Student Affairs office to collect your document.", 14)])
    add_request("Alex Johnson", "Student Inquiry", 8, "Information about summer registration dates",
                {"Inquiry subject": "Summer registration", "Category": "Registration"}, [], [])
    add_request("Alex Johnson", "Enrollment Certificate", 4, "Summer internship application",
                {"Academic term": "Summer 2027", "Recipient / organization": "TechCorp HR"}, [("Student ID", "Student ID.pdf")],
                [("Under Review", "Your documents are being verified by the Student Affairs team.", 1)])
    add_request("Alex Johnson", "Submit a Complaint", 2, "The quiet study area has been unavailable during the advertised evening opening hours.",
                {"Complaint title": "Library evening access", "Category": "Campus facilities"}, [], [])
    add_request("Mariam Hassan", "Enrollment Certificate", 1, "International exchange program",
                {"Academic term": "Spring 2027", "Recipient / organization": "Exchange Office"}, [("Student ID", "Mariam-student-id.pdf")], [])
    add_request("Omar Adel", "Student Inquiry", 3, "Academic calendar inquiry",
                {"Inquiry subject": "Academic calendar", "Category": "Academic calendar"}, [], [("Under Review", "Checking the updated academic calendar.", 2)])

    db.execute("INSERT INTO notifications (user_id, title, message, is_read, created_at) VALUES (?,?,?,?,?)",
               (admin_id, "Welcome to UniServe", "Your Student Affairs workspace is ready.", 0, ts(0)))
    db.commit()
    print("Demo database created at", db_path)
    print(f"  {len(students_csv)} students, {len(employees_csv)} employees, {len(admins_csv)} admins loaded from backend/data/*.csv")
    db.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--empty", action="store_true", help="schema + one admin only")
    seed(ap.parse_args().empty)
    sys.exit(0)
