"""One error format for the whole API:
{"error": {"code": "...", "message": "...", "fields": {"field": "msg"}}}"""
from flask import jsonify
from werkzeug.exceptions import HTTPException


class ApiError(Exception):
    def __init__(self, status: int, message: str, code: str = "error", fields: dict | None = None):
        super().__init__(message)
        self.status, self.message, self.code, self.fields = status, message, code, fields or {}


def _payload(status, code, message, fields=None):
    body = {"error": {"code": code, "message": message}}
    if fields:
        body["error"]["fields"] = fields
    return jsonify(body), status


def register_error_handlers(app) -> None:
    @app.errorhandler(ApiError)
    def api_error(e: ApiError):
        return _payload(e.status, e.code, e.message, e.fields)

    @app.errorhandler(413)
    def too_large(_e):
        return _payload(413, "too_large", "The upload is too large.")

    @app.errorhandler(HTTPException)
    def http_error(e: HTTPException):
        return _payload(e.code or 500, (e.name or "error").lower().replace(" ", "_"), e.description or e.name)

    @app.errorhandler(Exception)
    def unexpected(e: Exception):
        app.logger.exception("Unhandled error: %s", e)
        return _payload(500, "server_error", "Something went wrong on the server.")
