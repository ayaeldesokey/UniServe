# UniServe — Student Affairs Service Management System

Web application that moves Student Affairs services online. Students browse services, fill a request form,
upload the required documents and track the request. Employees review requests and change their status.
Administrators manage users and services.

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS 4 (the supplied Figma design) |
| Backend | Python 3.10+ · Flask REST API |
| Database | SQLite (`backend/schema.sql`, 13 tables, triggers, CHECK/UNIQUE/FK constraints) |
| Security | Signed JWT, scrypt password hashing, role-based access, login lock-out, upload validation |

The frontend talks to the API for **everything** (login, services, requests, files, notifications, users). Nothing is stored in the browser except the session token.

## Run it

Requirements: Python 3.10+, Node.js 20+.

```bash
# 1) backend  (terminal 1)
cd backend
pip install -r requirements.txt
python seed.py            # creates instance/uniserve.db with demo data (re-run to reset)
python run.py             # API on http://127.0.0.1:5000

# 2) frontend (terminal 2)
cd frontend
npm install
npm run dev               # http://localhost:5173  (proxies /api to the backend)
```

One-server mode (what you would deploy): `cd frontend && npm run build`, then `python run.py` — Flask serves the built app and the API on port 5000.

Tests: `cd backend && python -m unittest discover -s tests -v` (20 tests: auth, roles, uploads, workflow, privacy, DB rules).

## Accounts (loaded from `backend/data/*.csv`)

| Role | E-mail | Password |
|---|---|---|
| Student | alex.johnson@university.edu | UniServe2025! |
| Student | mariam.hassan@university.edu | Mariam2025! |
| Student | omar.adel@university.edu | Omar2025! |
| Student | nour.ahmed@university.edu | Nour2025! |
| Student | youssef.samir@university.edu | Youssef2025! |
| Student | salma.khaled@university.edu | Salma2025! |
| Employee | s.mitchell@university.edu | Sarah2025! |
| Employee | hany.ibrahim@university.edu | Hany2025! |
| Employee | reem.mostafa@university.edu | Reem2025! |
| Admin | d.roberts@university.edu | Daniel2025! |
| Admin | laila.farouk@university.edu | Laila2025! |

Accounts are not self-registered: Student Affairs prepares the CSV files and `seed.py` loads them. The CSV passwords are plain text only because this is a classroom demo; they are hashed (scrypt) when loaded. The login page does not show them.

## Features by role

* **Student** – dashboard, service catalogue (6 services), service details, request form with per-service fields and one upload slot per required document, request list with search/filter, request details with progress + history + download, notifications, profile and password change.
* **Employee** – dashboard, all requests, complaints, pages per status, request review (details + documents), status change with comment (rejection needs a reason), notified when a new request arrives.
* **Admin** – dashboard with totals, user management (create / edit / activate / deactivate, role details), service management (add / edit / enable / disable, required documents, form fields), read-only view of all requests.

## Business rules

* New request → status `Pending`, unique reference `US-<year>-<5 digits>`, history entry, notification to the student and to the employees.
* Allowed moves: `Pending → Under Review / Approved / Rejected`, `Under Review → Approved / Rejected`. `Approved` and `Rejected` are final (also enforced by a DB trigger).
* `Rejected` requires a non-empty comment (API + CHECK constraint).
* Mandatory documents must be uploaded; files must be PDF/JPG/PNG, ≤ 5 MB, and the real file content must match the extension.
* A student can only see their own requests and documents (others get 404). Disabled services are hidden from students.
* Deactivating a user, or changing a password, invalidates existing sessions immediately. An admin cannot deactivate themself, and the last active admin is protected.

## API (all under `/api`, JSON, `Authorization: Bearer <token>`)

`POST /auth/login` · `GET|PUT /auth/me` · `POST /auth/change-password` · `GET /services` · `POST|PUT /services` · `PATCH /services/:id/availability` ·
`GET|POST /requests` (multipart) · `GET /requests/:id` · `PATCH /requests/:id/status` · `GET /requests/:id/documents/:docId` ·
`GET /notifications` · `GET /notifications/unread-count` · `POST /notifications/read-all` · `PATCH /notifications/:id/read` ·
`GET /stats` · `GET /faculties` · `GET|POST /admin/users` · `PUT /admin/users/:id` · `PATCH /admin/users/:id/active`

## Folder structure

```
backend/   app/ (routes, security, files, serializers)  schema.sql  seed.py  data/*.csv  tests/
frontend/  src/ (pages, components, ui, api.ts, auth.tsx)
docs/      CHANGES_FROM_WORD_FILE.md
```
