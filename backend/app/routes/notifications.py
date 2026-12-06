from flask import Blueprint, g, jsonify

from ..db import get_db
from ..errors import ApiError
from ..security import auth_required
from ..serializers import notification_dict

bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")


@bp.get("")
@auth_required()
def list_notifications():
    db = get_db()
    rows = db.execute(
        "SELECT * FROM notifications WHERE user_id = ? ORDER BY notification_id DESC LIMIT 200", (g.user["user_id"],)
    ).fetchall()
    unread = db.execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0", (g.user["user_id"],)).fetchone()[0]
    return jsonify({"notifications": [notification_dict(r) for r in rows], "unread": unread})


@bp.get("/unread-count")
@auth_required()
def unread_count():
    n = get_db().execute("SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0", (g.user["user_id"],)).fetchone()[0]
    return jsonify({"unread": n})


@bp.post("/read-all")
@auth_required()
def read_all():
    db = get_db()
    with db:
        db.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0", (g.user["user_id"],))
    return jsonify({"unread": 0})


@bp.patch("/<int:notification_id>/read")
@auth_required()
def mark_read(notification_id):
    db = get_db()
    with db:
        cur = db.execute("UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?", (notification_id, g.user["user_id"]))
    if cur.rowcount == 0:
        raise ApiError(404, "Notification not found.", "not_found")
    return jsonify({"ok": True})
