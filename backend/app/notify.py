"""Create in-app notifications (SRS requirement 6)."""


def notify(db, user_id: int, title: str, message: str, request_id: int | None = None) -> None:
    db.execute(
        "INSERT INTO notifications (user_id, request_id, title, message) VALUES (?, ?, ?, ?)",
        (user_id, request_id, title, message),
    )


def notify_employees(db, title: str, message: str, request_id: int | None = None) -> None:
    rows = db.execute(
        "SELECT u.user_id FROM users u JOIN employees e ON e.user_id = u.user_id WHERE u.is_active = 1"
    ).fetchall()
    for r in rows:
        notify(db, r["user_id"], title, message, request_id)
