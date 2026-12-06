-- =====================================================================
-- UniServe - Student Affairs Service Management System
-- Relational schema (SQLite).  Implements the class diagram of the SRS
-- with table-per-subclass inheritance for User -> Student/Employee/Admin.
-- =====================================================================
PRAGMA foreign_keys = ON;

CREATE TABLE faculty (
    faculty_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name         TEXT NOT NULL UNIQUE
);

CREATE TABLE users (
    user_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name      TEXT NOT NULL CHECK (length(trim(full_name)) >= 3),
    email          TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash  TEXT NOT NULL,
    role           TEXT NOT NULL CHECK (role IN ('Student', 'Employee', 'Admin')),
    phone          TEXT,
    is_active      INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    token_version  INTEGER NOT NULL DEFAULT 0,
    created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE students (
    user_id       INTEGER PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
    student_code  TEXT NOT NULL UNIQUE,
    level         INTEGER NOT NULL CHECK (level BETWEEN 1 AND 7),
    faculty_id    INTEGER NOT NULL REFERENCES faculty(faculty_id) ON DELETE RESTRICT
);

CREATE TABLE employees (
    user_id        INTEGER PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
    employee_code  TEXT NOT NULL UNIQUE,
    job_title      TEXT NOT NULL
);

CREATE TABLE admins (
    user_id  INTEGER PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE services (
    service_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name             TEXT NOT NULL UNIQUE,
    description      TEXT NOT NULL,
    category         TEXT NOT NULL DEFAULT 'Document'
                     CHECK (category IN ('Document', 'Inquiry', 'Complaint')),
    processing_time  TEXT NOT NULL,
    icon             TEXT NOT NULL DEFAULT 'file',
    is_available     INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),
    managed_by       INTEGER NOT NULL REFERENCES admins(user_id) ON DELETE RESTRICT,
    created_at       TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE required_documents (
    doc_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    service_id    INTEGER NOT NULL REFERENCES services(service_id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    is_mandatory  INTEGER NOT NULL DEFAULT 1 CHECK (is_mandatory IN (0, 1)),
    UNIQUE (service_id, name)
);

-- Dynamic form definition of a service (what the student must fill in).
CREATE TABLE service_fields (
    field_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    service_id   INTEGER NOT NULL REFERENCES services(service_id) ON DELETE CASCADE,
    label        TEXT NOT NULL,
    field_type   TEXT NOT NULL DEFAULT 'text' CHECK (field_type IN ('text', 'select')),
    options      TEXT,                       -- JSON array, only for 'select'
    is_required  INTEGER NOT NULL DEFAULT 1 CHECK (is_required IN (0, 1)),
    sort_order   INTEGER NOT NULL DEFAULT 0,
    UNIQUE (service_id, label)
);

CREATE TABLE requests (
    request_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    reference_number  TEXT NOT NULL UNIQUE,
    student_id        INTEGER NOT NULL REFERENCES students(user_id) ON DELETE RESTRICT,
    service_id        INTEGER NOT NULL REFERENCES services(service_id) ON DELETE RESTRICT,
    details           TEXT NOT NULL CHECK (length(trim(details)) >= 10),
    status            TEXT NOT NULL DEFAULT 'Pending'
                      CHECK (status IN ('Pending', 'Under Review', 'Approved', 'Rejected')),
    submitted_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Answers to the service form, stored as a snapshot (label + value) so that
-- later edits of a service never change the history of old requests.
CREATE TABLE request_details (
    request_id  INTEGER NOT NULL REFERENCES requests(request_id) ON DELETE CASCADE,
    label       TEXT NOT NULL,
    value       TEXT NOT NULL,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (request_id, label)
);

CREATE TABLE uploaded_documents (
    document_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id         INTEGER NOT NULL REFERENCES requests(request_id) ON DELETE CASCADE,
    doc_id             INTEGER REFERENCES required_documents(doc_id) ON DELETE SET NULL,
    requirement_name   TEXT,                 -- snapshot of the requirement name
    file_name          TEXT NOT NULL,        -- original (sanitised) file name
    file_path          TEXT NOT NULL UNIQUE, -- stored name inside the uploads folder
    mime_type          TEXT NOT NULL,
    file_size          INTEGER NOT NULL CHECK (file_size > 0),
    uploaded_at        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE status_updates (
    update_id    INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id   INTEGER NOT NULL REFERENCES requests(request_id) ON DELETE CASCADE,
    employee_id  INTEGER REFERENCES employees(user_id) ON DELETE SET NULL, -- NULL = system (initial entry)
    old_status   TEXT CHECK (old_status IS NULL OR old_status IN ('Pending', 'Under Review', 'Approved', 'Rejected')),
    new_status   TEXT NOT NULL CHECK (new_status IN ('Pending', 'Under Review', 'Approved', 'Rejected')),
    comment      TEXT,
    updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
    -- A rejection must always carry a reason (UC-07)
    CHECK (new_status <> 'Rejected' OR length(trim(coalesce(comment, ''))) > 0)
);

CREATE TABLE notifications (
    notification_id  INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id          INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    request_id       INTEGER REFERENCES requests(request_id) ON DELETE CASCADE,
    title            TEXT NOT NULL,
    message          TEXT NOT NULL,
    is_read          INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
    created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_requests_student   ON requests(student_id);
CREATE INDEX idx_requests_service   ON requests(service_id);
CREATE INDEX idx_requests_status    ON requests(status);
CREATE INDEX idx_updates_request    ON status_updates(request_id);
CREATE INDEX idx_documents_request  ON uploaded_documents(request_id);
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read);

-- ---------------------------------------------------------------------
-- Triggers: integrity rules that a plain CHECK cannot express
-- ---------------------------------------------------------------------
-- Role consistency of the table-per-subclass mapping (SRS 12.3 limitation)
CREATE TRIGGER trg_students_role BEFORE INSERT ON students
WHEN (SELECT role FROM users WHERE user_id = NEW.user_id) <> 'Student'
BEGIN SELECT RAISE(ABORT, 'users.role must be Student'); END;

CREATE TRIGGER trg_employees_role BEFORE INSERT ON employees
WHEN (SELECT role FROM users WHERE user_id = NEW.user_id) <> 'Employee'
BEGIN SELECT RAISE(ABORT, 'users.role must be Employee'); END;

CREATE TRIGGER trg_admins_role BEFORE INSERT ON admins
WHEN (SELECT role FROM users WHERE user_id = NEW.user_id) <> 'Admin'
BEGIN SELECT RAISE(ABORT, 'users.role must be Admin'); END;

-- The role of an account never changes after creation
CREATE TRIGGER trg_users_role_immutable BEFORE UPDATE OF role ON users
WHEN NEW.role <> OLD.role
BEGIN SELECT RAISE(ABORT, 'role cannot be changed'); END;

-- Approved / Rejected are final statuses
CREATE TRIGGER trg_requests_final_status BEFORE UPDATE OF status ON requests
WHEN OLD.status IN ('Approved', 'Rejected') AND NEW.status <> OLD.status
BEGIN SELECT RAISE(ABORT, 'a final status cannot be changed'); END;
