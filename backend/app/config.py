"""Application configuration (all values can be overridden with env vars)."""
import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
INSTANCE_DIR = Path(os.environ.get("UNISERVE_INSTANCE", BASE_DIR / "instance"))


def _load_secret_key() -> str:
    """Use UNISERVE_SECRET_KEY if set, otherwise create one once and keep it
    on disk so that tokens survive a server restart in development."""
    env = os.environ.get("UNISERVE_SECRET_KEY")
    if env:
        return env
    INSTANCE_DIR.mkdir(parents=True, exist_ok=True)
    key_file = INSTANCE_DIR / "secret.key"
    if not key_file.exists():
        key_file.write_text(secrets.token_hex(32))
    return key_file.read_text().strip()


class Config:
    SECRET_KEY = _load_secret_key()
    DATABASE = str(INSTANCE_DIR / "uniserve.db")
    UPLOAD_FOLDER = str(INSTANCE_DIR / "uploads")
    TOKEN_HOURS = int(os.environ.get("UNISERVE_TOKEN_HOURS", "8"))
    CORS_ORIGINS = [
        o.strip()
        for o in os.environ.get("UNISERVE_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
        if o.strip()
    ]
    # Uploads
    MAX_FILE_BYTES = 5 * 1024 * 1024          # 5 MB per file
    MAX_FILES_PER_REQUEST = 10
    MAX_CONTENT_LENGTH = 30 * 1024 * 1024     # hard cap for a whole HTTP request
    ALLOWED_EXTENSIONS = {".pdf": "application/pdf", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png"}
    # Login protection
    MAX_LOGIN_ATTEMPTS = 5
    LOCKOUT_MINUTES = 5
    # Where the built React app lives (served by Flask when it exists)
    FRONTEND_DIST = str(BASE_DIR.parent / "frontend" / "dist")
    TESTING = False
