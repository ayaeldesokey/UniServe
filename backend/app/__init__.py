"""UniServe - Student Affairs Service Management System (Flask API)."""
from importlib import import_module
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory

from . import db
from .config import Config
from .errors import register_error_handlers


def create_app(config: dict | None = None) -> Flask:
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)
    if config:
        app.config.update(config)

    Path(app.config["UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)
    if not Path(app.config["DATABASE"]).exists():
        db.init_db(app.config["DATABASE"]).close()   # first run: empty schema (use seed.py for demo data)
    db.init_app(app)
    register_error_handlers(app)

    # Every route file is a separate module (one per team member's part).
    # A module that has not been added to the project yet is simply skipped.
    for name in ("auth", "admin", "notifications", "stats", "services", "requests"):
        try:
            module = import_module(f".routes.{name}", __package__)
        except ModuleNotFoundError as e:
            if e.name != f"{__package__}.routes.{name}":
                raise            # a real missing dependency, not a missing part
            continue
        app.register_blueprint(module.bp)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "app": "UniServe"})

    @app.after_request
    def add_headers(resp):
        # CORS (only for the configured frontend origins)
        origin = request.headers.get("Origin")
        if origin and origin in app.config["CORS_ORIGINS"]:
            resp.headers["Access-Control-Allow-Origin"] = origin
            resp.headers["Vary"] = "Origin"
            resp.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
            resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        # Basic hardening headers
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["X-Frame-Options"] = "DENY"
        resp.headers["Referrer-Policy"] = "same-origin"
        if request.path.startswith("/api/"):
            resp.headers["Cache-Control"] = "no-store"
        return resp

    @app.route("/api/<path:_any>", methods=["OPTIONS"])
    def preflight(_any):
        return ("", 204)

    # In production the built React app is served by Flask itself.
    dist = Path(app.config["FRONTEND_DIST"])

    @app.get("/", defaults={"path": ""})
    @app.get("/<path:path>")
    def spa(path):
        if path.startswith("api/"):
            return jsonify({"error": {"code": "not_found", "message": "Unknown API endpoint."}}), 404
        if not dist.is_dir():
            return jsonify({"message": "UniServe API is running. Start the frontend with `npm run dev` (or build it with `npm run build`)."})
        target = (dist / path).resolve()
        if path and target.is_file() and dist.resolve() in target.parents:
            return send_from_directory(dist, path)
        return send_from_directory(dist, "index.html")

    return app
