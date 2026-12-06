from flask import Blueprint, g, jsonify

from ..db import get_db
from ..security import auth_required
from ..utils import STATUSES

bp = Blueprint("stats", __name__, url_prefix="/api")


@bp.get("/stats")
@auth_required()
def stats():
    """Dashboard numbers. Students see their own totals, staff see everything."""
    db = get_db()
    sql, params = "SELECT status, COUNT(*) AS n FROM requests", ()
    if g.user["role"] == "Student":
        sql, params = sql + " WHERE student_id = ?", (g.user["user_id"],)
    counts = {s: 0 for s in STATUSES}
    for r in db.execute(sql + " GROUP BY status", params):
        counts[r["status"]] = r["n"]
    data = {"total": sum(counts.values()), "by_status": counts}
    if g.user["role"] == "Admin":
        data["users"] = db.execute("SELECT COUNT(*) FROM users WHERE is_active = 1").fetchone()[0]
        data["services"] = db.execute("SELECT COUNT(*) FROM services WHERE is_available = 1").fetchone()[0]
    return jsonify(data)
