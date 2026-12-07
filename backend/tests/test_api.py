"""API tests. Run from the backend folder:  python -m unittest discover -s tests -v"""
import io
import os
import sys
import tempfile
import unittest
from pathlib import Path

_tmp = tempfile.mkdtemp(prefix="uniserve-test-")
os.environ["UNISERVE_INSTANCE"] = _tmp
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import seed as seeder                      # noqa: E402
from app import create_app                 # noqa: E402
from app import security                   # noqa: E402

PASSWORDS = {"alex.johnson@university.edu": "UniServe2025!", "mariam.hassan@university.edu": "Mariam2025!",
             "s.mitchell@university.edu": "Sarah2025!", "d.roberts@university.edu": "Daniel2025!"}
PW = PASSWORDS["alex.johnson@university.edu"]
PDF = b"%PDF-1.4\n%test\n"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 20


class ApiTest(unittest.TestCase):
    def setUp(self):
        seeder.seed()
        security._failed.clear()
        self.app = create_app({"TESTING": True})
        self.c = self.app.test_client()

    # -- helpers
    def login(self, email, password=None):
        password = password or PASSWORDS.get(email, PW)
        r = self.c.post("/api/auth/login", json={"email": email, "password": password})
        return r

    def h(self, email, password=None):
        r = self.login(email, password)
        self.assertEqual(r.status_code, 200, r.get_json())
        return {"Authorization": "Bearer " + r.get_json()["token"]}

    def student(self): return self.h("alex.johnson@university.edu")
    def other(self): return self.h("mariam.hassan@university.edu")
    def staff(self): return self.h("s.mitchell@university.edu")
    def admin(self): return self.h("d.roberts@university.edu")

    def service(self, headers, name):
        for s in self.c.get("/api/services", headers=headers).get_json()["services"]:
            if s["name"] == name:
                return s

    def submit(self, headers, service_name="Enrollment Certificate", files=True, **over):
        s = self.service(headers, service_name)
        data = {"service_id": str(s["id"]), "details": "I need this for my visa application.",
                "fields": '{"Academic term": "Fall 2026", "Recipient / organization": "Embassy"}'}
        if files:
            for d in s["required_documents"]:
                if d["is_mandatory"]:
                    data[f"doc_{d['id']}"] = (io.BytesIO(PDF), "id.pdf")
        data.update(over)
        return self.c.post("/api/requests", data=data, headers=headers, content_type="multipart/form-data")

    # -- authentication
    def test_login_ok_and_me(self):
        r = self.login("alex.johnson@university.edu")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json()["user"]["role"], "Student")
        self.assertEqual(r.get_json()["user"]["student_code"], "STU-2025-0042")
        me = self.c.get("/api/auth/me", headers={"Authorization": "Bearer " + r.get_json()["token"]})
        self.assertEqual(me.get_json()["user"]["email"], "alex.johnson@university.edu")

    def test_login_wrong_password_and_lockout(self):
        for _ in range(5):
            self.assertEqual(self.login("alex.johnson@university.edu", "wrong-pass1").status_code, 401)
        self.assertEqual(self.login("alex.johnson@university.edu").status_code, 429)

    def test_requires_token(self):
        self.assertEqual(self.c.get("/api/requests").status_code, 401)
        self.assertEqual(self.c.get("/api/requests", headers={"Authorization": "Bearer junk"}).status_code, 401)

    def test_roles_are_enforced(self):
        self.assertEqual(self.c.get("/api/admin/users", headers=self.student()).status_code, 403)
        self.assertEqual(self.c.get("/api/admin/users", headers=self.staff()).status_code, 403)
        self.assertEqual(self.c.post("/api/services", json={}, headers=self.staff()).status_code, 403)
        self.assertEqual(self.c.post("/api/requests", data={}, headers=self.staff()).status_code, 403)
        self.assertEqual(self.c.patch("/api/requests/1/status", json={"status": "Approved"}, headers=self.student()).status_code, 403)
        self.assertEqual(self.c.patch("/api/requests/1/status", json={"status": "Approved"}, headers=self.admin()).status_code, 403)

    def test_change_password_invalidates_old_token(self):
        h = self.student()
        r = self.c.post("/api/auth/change-password", json={"current_password": PW, "new_password": "NewPass123"}, headers=h)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.c.get("/api/auth/me", headers=h).status_code, 401)
        new_h = {"Authorization": "Bearer " + r.get_json()["token"]}
        self.assertEqual(self.c.get("/api/auth/me", headers=new_h).status_code, 200)

    # -- services
    def test_students_only_see_available_services(self):
        a = self.admin()
        s = self.service(a, "Academic Transcript")
        r = self.c.patch(f"/api/services/{s['id']}/availability", json={"is_available": False}, headers=a)
        self.assertEqual(r.status_code, 200)
        names = [x["name"] for x in self.c.get("/api/services", headers=self.student()).get_json()["services"]]
        self.assertNotIn("Academic Transcript", names)
        all_names = [x["name"] for x in self.c.get("/api/services?all=1", headers=a).get_json()["services"]]
        self.assertIn("Academic Transcript", all_names)
        # and a student cannot submit to a disabled service
        r = self.c.post("/api/requests", data={"service_id": str(s["id"]), "details": "x" * 12}, headers=self.student(), content_type="multipart/form-data")
        self.assertEqual(r.status_code, 409)

    def test_admin_creates_and_edits_service(self):
        a = self.admin()
        body = {"name": "Housing Letter", "description": "Letter proving university housing.", "category": "Document",
                "processing_time": "2 days", "icon": "file",
                "required_documents": [{"name": "Student ID", "is_mandatory": True}],
                "fields": [{"label": "Building", "type": "select", "options": ["A", "B"], "required": True}]}
        r = self.c.post("/api/services", json=body, headers=a)
        self.assertEqual(r.status_code, 201, r.get_json())
        sid = r.get_json()["service"]["id"]
        self.assertEqual(self.c.post("/api/services", json=body, headers=a).status_code, 422)   # duplicate name
        body["fields"] = []
        r = self.c.put(f"/api/services/{sid}", json=body, headers=a)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.get_json()["service"]["fields"], [])

    # -- submitting requests
    def test_submit_request_ok(self):
        r = self.submit(self.student())
        self.assertEqual(r.status_code, 201, r.get_json())
        req = r.get_json()["request"]
        self.assertEqual(req["status"], "Pending")
        self.assertRegex(req["reference_number"], r"^US-\d{4}-\d{5}$")
        self.assertEqual(len(req["documents"]), 1)
        self.assertEqual(req["history"][0]["new_status"], "Pending")

    def test_submit_validation(self):
        h = self.student()
        r = self.submit(h, files=False, details="short")
        self.assertEqual(r.status_code, 422)
        fields = r.get_json()["error"]["fields"]
        self.assertIn("details", fields)
        self.assertTrue(any(k.startswith("doc_") for k in fields))
        r = self.submit(h, fields='{"Academic term": "Winter 2099", "Recipient / organization": "X"}')
        self.assertIn("field:Academic term", r.get_json()["error"]["fields"])

    def test_upload_rejects_fake_and_big_files(self):
        h = self.student()
        s = self.service(h, "Enrollment Certificate")
        key = f"doc_{s['required_documents'][0]['id']}"
        base = {"service_id": str(s["id"]), "details": "needed for visa",
                "fields": '{"Academic term": "Fall 2026", "Recipient / organization": "Embassy"}'}
        fake = dict(base, **{key: (io.BytesIO(b"MZ this is an exe"), "evil.pdf")})
        self.assertEqual(self.c.post("/api/requests", data=fake, headers=h, content_type="multipart/form-data").status_code, 422)
        exe = dict(base, **{key: (io.BytesIO(PDF), "evil.exe")})
        self.assertEqual(self.c.post("/api/requests", data=exe, headers=h, content_type="multipart/form-data").status_code, 422)
        big = dict(base, **{key: (io.BytesIO(PDF + b"0" * (5 * 1024 * 1024)), "big.pdf")})
        self.assertEqual(self.c.post("/api/requests", data=big, headers=h, content_type="multipart/form-data").status_code, 422)
        self.assertEqual(len(list(Path(self.app.config["UPLOAD_FOLDER"]).glob("*"))), 4)   # only the seeded demo files remain

    # -- privacy
    def test_student_sees_only_own_requests(self):
        mine = self.c.get("/api/requests", headers=self.student()).get_json()["requests"]
        self.assertTrue(mine and all(r["student"]["name"] == "Alex Johnson" for r in mine))
        everyone = self.c.get("/api/requests", headers=self.staff()).get_json()["requests"]
        self.assertGreater(len(everyone), len(mine))
        emma = next(r for r in everyone if r["student"]["name"] == "Mariam Hassan")
        self.assertEqual(self.c.get(f"/api/requests/{emma['id']}", headers=self.student()).status_code, 404)
        self.assertEqual(self.c.get(f"/api/requests/{emma['id']}", headers=self.other()).status_code, 200)

    def test_document_download_is_protected(self):
        r = self.submit(self.student()).get_json()["request"]
        url = f"/api/requests/{r['id']}/documents/{r['documents'][0]['id']}"
        self.assertEqual(self.c.get(url).status_code, 401)
        self.assertEqual(self.c.get(url, headers=self.other()).status_code, 404)
        ok = self.c.get(url, headers=self.staff())
        self.assertEqual(ok.status_code, 200)
        self.assertTrue(ok.data.startswith(b"%PDF"))
        self.assertEqual(self.c.get(url, headers=self.student()).status_code, 200)

    # -- employee workflow
    def test_status_workflow_notifications_and_history(self):
        req = self.submit(self.student()).get_json()["request"]
        s = self.staff()
        self.assertEqual(self.c.patch(f"/api/requests/{req['id']}/status", json={"status": "Bogus"}, headers=s).status_code, 422)
        r = self.c.patch(f"/api/requests/{req['id']}/status", json={"status": "Under Review"}, headers=s)
        self.assertEqual(r.status_code, 200)
        # rejection needs a reason
        r = self.c.patch(f"/api/requests/{req['id']}/status", json={"status": "Rejected", "comment": "  "}, headers=s)
        self.assertEqual(r.status_code, 422)
        r = self.c.patch(f"/api/requests/{req['id']}/status", json={"status": "Rejected", "comment": "Blurry scan"}, headers=s)
        self.assertEqual(r.status_code, 200)
        detail = r.get_json()["request"]
        self.assertEqual([h["new_status"] for h in detail["history"]], ["Pending", "Under Review", "Rejected"])
        self.assertEqual(detail["history"][-1]["by"], "Sarah Mitchell")
        # final status cannot be changed
        self.assertEqual(self.c.patch(f"/api/requests/{req['id']}/status", json={"status": "Approved"}, headers=s).status_code, 409)
        # student got notified
        notes = self.c.get("/api/notifications", headers=self.student()).get_json()
        self.assertTrue(any("Rejected" in n["title"] and req["reference_number"] in n["message"] for n in notes["notifications"]))
        self.assertGreater(notes["unread"], 0)
        self.c.post("/api/notifications/read-all", headers=self.student())
        self.assertEqual(self.c.get("/api/notifications/unread-count", headers=self.student()).get_json()["unread"], 0)

    def test_employees_are_notified_of_new_requests(self):
        before = self.c.get("/api/notifications/unread-count", headers=self.staff()).get_json()["unread"]
        self.submit(self.student())
        after = self.c.get("/api/notifications/unread-count", headers=self.staff()).get_json()["unread"]
        self.assertEqual(after, before + 1)

    def test_filters(self):
        s = self.staff()
        pending = self.c.get("/api/requests?status=Pending", headers=s).get_json()["requests"]
        self.assertTrue(pending and all(r["status"] == "Pending" for r in pending))
        complaints = self.c.get("/api/requests?category=Complaint", headers=s).get_json()["requests"]
        self.assertTrue(complaints and all(r["service"]["category"] == "Complaint" for r in complaints))
        found = self.c.get("/api/requests?q=library", headers=s).get_json()["requests"]
        self.assertEqual(len(found), 1)
        self.assertEqual(self.c.get("/api/requests?status=Nope", headers=s).status_code, 400)

    def test_stats(self):
        st = self.c.get("/api/stats", headers=self.student()).get_json()
        self.assertEqual(st["total"], sum(st["by_status"].values()))
        adm = self.c.get("/api/stats", headers=self.admin()).get_json()
        self.assertGreater(adm["total"], st["total"])
        self.assertIn("users", adm)

    # -- user management
    def test_admin_user_lifecycle(self):
        a = self.admin()
        fac = self.c.get("/api/faculties", headers=a).get_json()["faculties"][0]["id"]
        body = {"full_name": "New Student", "email": "new.student@university.edu", "password": "Passw0rd!x", "role": "Student",
                "student_code": "202300999", "level": 1, "faculty_id": fac}
        r = self.c.post("/api/admin/users", json=body, headers=a)
        self.assertEqual(r.status_code, 201, r.get_json())
        uid = r.get_json()["user"]["id"]
        self.assertEqual(self.c.post("/api/admin/users", json=body, headers=a).status_code, 422)          # duplicate e-mail / code
        self.assertEqual(self.login("new.student@university.edu", "Passw0rd!x").status_code, 200)
        # deactivation locks the user out immediately, even with a valid token
        h = self.h("new.student@university.edu", "Passw0rd!x")
        self.assertEqual(self.c.patch(f"/api/admin/users/{uid}/active", json={"is_active": False}, headers=a).status_code, 200)
        self.assertEqual(self.c.get("/api/auth/me", headers=h).status_code, 401)
        self.assertEqual(self.login("new.student@university.edu", "Passw0rd!x").status_code, 403)

    def test_admin_cannot_lock_everyone_out(self):
        a = self.admin()
        me = self.c.get("/api/auth/me", headers=a).get_json()["user"]["id"]
        r = self.c.patch(f"/api/admin/users/{me}/active", json={"is_active": False}, headers=a)
        self.assertEqual(r.status_code, 409)

    def test_weak_password_rejected(self):
        a = self.admin()
        r = self.c.post("/api/admin/users", json={"full_name": "Emp Two", "email": "e2@university.edu", "password": "short", "role": "Employee",
                                                  "employee_code": "EMP-0022", "job_title": "Officer"}, headers=a)
        self.assertEqual(r.status_code, 422)
        self.assertIn("password", r.get_json()["error"]["fields"])

    def test_database_rules(self):
        """Constraints and triggers hold even if the application had a bug."""
        import sqlite3
        db = sqlite3.connect(self.app.config["DATABASE"])
        db.execute("PRAGMA foreign_keys = ON")
        with self.assertRaises(sqlite3.IntegrityError):      # final status is locked
            db.execute("UPDATE requests SET status = 'Pending' WHERE status = 'Approved'")
        with self.assertRaises(sqlite3.IntegrityError):      # rejection without reason
            db.execute("INSERT INTO status_updates (request_id, new_status) VALUES (1, 'Rejected')")
        sid = db.execute("SELECT user_id FROM users WHERE role = 'Student' LIMIT 1").fetchone()[0]
        with self.assertRaises(sqlite3.IntegrityError):      # role/child-table mismatch
            db.execute("INSERT INTO admins (user_id) VALUES (?)", (sid,))
        with self.assertRaises(sqlite3.IntegrityError):      # role is immutable
            db.execute("UPDATE users SET role = 'Admin' WHERE user_id = ?", (sid,))
        db.close()


if __name__ == "__main__":
    unittest.main()
