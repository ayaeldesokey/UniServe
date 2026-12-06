"""Safe handling of uploaded files: size, extension AND real content type."""
import os
import re
import uuid
from pathlib import Path

from flask import current_app

from .errors import ApiError

MAGIC = {
    ".pdf": (b"%PDF-",),
    ".png": (b"\x89PNG\r\n\x1a\n",),
    ".jpg": (b"\xff\xd8\xff",),
    ".jpeg": (b"\xff\xd8\xff",),
}


def clean_name(name: str) -> str:
    name = os.path.basename((name or "").replace("\\", "/"))
    name = re.sub(r"[\x00-\x1f<>:\"|?*]", "", name).strip(" .")
    return name[:120] or "document"


def read_upload(storage, field: str) -> dict:
    """Validate one uploaded file and return its bytes + metadata."""
    cfg = current_app.config
    name = clean_name(storage.filename)
    ext = Path(name).suffix.lower()
    if ext not in cfg["ALLOWED_EXTENSIONS"]:
        raise ApiError(422, "Only PDF, JPG and PNG files are allowed.", "validation_error", {field: "Only PDF, JPG or PNG files are allowed."})
    content = storage.read(cfg["MAX_FILE_BYTES"] + 1)
    if not content:
        raise ApiError(422, "The file is empty.", "validation_error", {field: "The file is empty."})
    if len(content) > cfg["MAX_FILE_BYTES"]:
        mb = cfg["MAX_FILE_BYTES"] // (1024 * 1024)
        raise ApiError(422, f"Each file must be at most {mb} MB.", "validation_error", {field: f"File is larger than {mb} MB."})
    if not any(content.startswith(sig) for sig in MAGIC[ext]):
        raise ApiError(422, "The file content does not match its extension.", "validation_error", {field: "The file content does not match its extension."})
    return {"name": name, "ext": ext, "mime": cfg["ALLOWED_EXTENSIONS"][ext], "content": content}


def save_bytes(info: dict) -> str:
    """Write to the uploads folder with a random name; return the stored name."""
    folder = Path(current_app.config["UPLOAD_FOLDER"])
    folder.mkdir(parents=True, exist_ok=True)
    stored = uuid.uuid4().hex + info["ext"]
    (folder / stored).write_bytes(info["content"])
    return stored


def remove_stored(stored_names) -> None:
    folder = Path(current_app.config["UPLOAD_FOLDER"])
    for n in stored_names:
        try:
            (folder / n).unlink()
        except OSError:
            pass
