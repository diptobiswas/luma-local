from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import tempfile
import threading
import uuid
import zipfile
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.background import BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator

from backend.image_ops import apply_adjustments, encode_image, open_original, validate_original

API_PREFIX = "/api"
ID_PATTERN = re.compile(r"^[0-9a-f]{32}$")
ALLOWED_SUFFIXES = {".arw", ".jpg", ".jpeg", ".png"}
DEFAULT_MAX_FILES = 100
DEFAULT_MAX_FILE_BYTES = 512 * 1024 * 1024
DEFAULT_MAX_TOTAL_BYTES = 2 * 1024 * 1024 * 1024


class CropSettings(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    width: float = Field(gt=0, le=1)
    height: float = Field(gt=0, le=1)

    @model_validator(mode="after")
    def validate_bounds(self) -> "CropSettings":
        if self.x + self.width > 1 or self.y + self.height > 1:
            raise ValueError("crop rectangle must be fully within the image")
        return self


class EditSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")

    exposure: float = Field(default=0, ge=-5, le=5)
    contrast: float = Field(default=0, ge=-100, le=100)
    highlights: float = Field(default=0, ge=-100, le=100)
    shadows: float = Field(default=0, ge=-100, le=100)
    whites: float = Field(default=0, ge=-100, le=100)
    blacks: float = Field(default=0, ge=-100, le=100)
    temperature: float = Field(default=0, ge=-100, le=100)
    tint: float = Field(default=0, ge=-100, le=100)
    vibrance: float = Field(default=0, ge=-100, le=100)
    saturation: float = Field(default=0, ge=-100, le=100)
    clarity: float = Field(default=0, ge=-100, le=100)
    crop: CropSettings | None = None


class PreviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    settings: EditSettings = Field(default_factory=EditSettings)
    max_dimension: int = Field(default=2048, ge=256, le=4096)
    quality: int = Field(default=88, ge=40, le=95)


class ExportItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    photo_id: str
    settings: EditSettings = Field(default_factory=EditSettings)
    filename: str | None = Field(default=None, min_length=1, max_length=180)


class ExportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    photos: list[ExportItem] = Field(min_length=1, max_length=DEFAULT_MAX_FILES)
    format: Literal["jpeg", "png"] = "jpeg"
    quality: int = Field(default=92, ge=40, le=100)
    max_dimension: int | None = Field(default=None, ge=64, le=12000)


@dataclass(frozen=True)
class Photo:
    id: str
    name: str
    original_path: Path
    size_bytes: int


@dataclass
class Session:
    id: str
    directory: Path
    photos: dict[str, Photo] = field(default_factory=dict)


class Store:
    def __init__(self, root: Path):
        self.root = root.resolve()
        self.root.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.sessions: dict[str, Session] = {}
        self.lock = threading.RLock()

    @staticmethod
    def validate_id(value: str, kind: str) -> None:
        if not ID_PATTERN.fullmatch(value):
            raise HTTPException(status_code=404, detail=f"{kind} not found")

    def create_session(self) -> Session:
        session_id = uuid.uuid4().hex
        directory = self.root / "sessions" / session_id
        (directory / "originals").mkdir(parents=True, mode=0o700)
        (directory / "cache").mkdir(mode=0o700)
        session = Session(id=session_id, directory=directory)
        with self.lock:
            self.sessions[session_id] = session
        return session

    def session(self, session_id: str) -> Session:
        self.validate_id(session_id, "Session")
        with self.lock:
            session = self.sessions.get(session_id)
        if session is None:
            raise HTTPException(status_code=404, detail="Session not found")
        return session

    def photo(self, session_id: str, photo_id: str) -> tuple[Session, Photo]:
        session = self.session(session_id)
        self.validate_id(photo_id, "Photo")
        with self.lock:
            photo = session.photos.get(photo_id)
        if photo is None:
            raise HTTPException(status_code=404, detail="Photo not found")
        return session, photo


def _safe_display_name(filename: str | None) -> tuple[str, str]:
    if not filename or "\x00" in filename:
        raise HTTPException(status_code=400, detail="Every upload needs a valid filename")
    if "/" in filename or "\\" in filename:
        raise HTTPException(status_code=400, detail="Unsafe filename")
    basename = Path(filename).name
    if basename != filename or basename in {"", ".", ".."}:
        raise HTTPException(status_code=400, detail="Unsafe filename")
    suffix = Path(basename).suffix.lower()
    if suffix not in ALLOWED_SUFFIXES:
        raise HTTPException(status_code=415, detail=f"Unsupported file type: {suffix or 'none'}")
    return basename, suffix


def _photo_payload(session_id: str, photo: Photo) -> dict[str, object]:
    base = f"{API_PREFIX}/sessions/{session_id}/photos/{photo.id}"
    return {
        "id": photo.id,
        "name": photo.name,
        "size_bytes": photo.size_bytes,
        "thumbnail_url": f"{base}/thumbnail",
        "base_preview_url": f"{base}/base-preview",
    }


def _unique_zip_name(requested: str, suffix: str, used: set[str]) -> str:
    basename = requested.replace("\\", "/").rsplit("/", 1)[-1]
    stem = Path(basename).stem or "photo"
    stem = "".join(character if character.isprintable() else "_" for character in stem)
    stem = stem.strip(" .") or "photo"
    candidate = f"{stem}{suffix}"
    index = 2
    while candidate.lower() in used:
        candidate = f"{stem}-{index}{suffix}"
        index += 1
    used.add(candidate.lower())
    return candidate


def create_app(data_dir: Path | None = None) -> FastAPI:
    owns_root = data_dir is None and "ARW_STUDIO_DATA_DIR" not in os.environ
    root = data_dir or Path(
        os.environ.get("ARW_STUDIO_DATA_DIR")
        or tempfile.mkdtemp(prefix="arw-studio-")
    )
    store = Store(root)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        yield
        if owns_root:
            shutil.rmtree(store.root, ignore_errors=True)

    app = FastAPI(title="ARW Studio API", version="1.0.0", lifespan=lifespan)
    app.state.store = store
    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d{1,5})?$",
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    @app.get(f"{API_PREFIX}/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post(f"{API_PREFIX}/import", status_code=201)
    async def import_photos(
        files: Annotated[list[UploadFile], File(description="ARW, JPEG, or PNG originals")],
    ) -> dict[str, object]:
        max_files = int(os.environ.get("ARW_STUDIO_MAX_FILES", DEFAULT_MAX_FILES))
        max_file_bytes = int(os.environ.get("ARW_STUDIO_MAX_FILE_BYTES", DEFAULT_MAX_FILE_BYTES))
        max_total_bytes = int(os.environ.get("ARW_STUDIO_MAX_TOTAL_BYTES", DEFAULT_MAX_TOTAL_BYTES))
        if not files:
            raise HTTPException(status_code=400, detail="Select at least one photo")
        if len(files) > max_files:
            raise HTTPException(status_code=413, detail=f"Maximum {max_files} files per import")

        session = store.create_session()
        total_bytes = 0
        try:
            for upload in files:
                display_name, suffix = _safe_display_name(upload.filename)
                photo_id = uuid.uuid4().hex
                target = session.directory / "originals" / f"{photo_id}{suffix}"
                size = 0
                with target.open("xb") as destination:
                    while chunk := await upload.read(1024 * 1024):
                        size += len(chunk)
                        total_bytes += len(chunk)
                        if size > max_file_bytes or total_bytes > max_total_bytes:
                            raise HTTPException(status_code=413, detail="Import size limit exceeded")
                        destination.write(chunk)
                if size == 0:
                    raise HTTPException(status_code=400, detail=f"{display_name} is empty")
                try:
                    validate_original(target)
                except Exception as exc:
                    raise HTTPException(
                        status_code=422,
                        detail=f"{display_name} is not a decodable {suffix.lstrip('.').upper()} image",
                    ) from exc
                photo = Photo(
                    id=photo_id,
                    name=display_name,
                    original_path=target,
                    size_bytes=size,
                )
                with store.lock:
                    session.photos[photo_id] = photo
            return {
                "session_id": session.id,
                "photos": [_photo_payload(session.id, photo) for photo in session.photos.values()],
            }
        except Exception:
            with store.lock:
                store.sessions.pop(session.id, None)
            shutil.rmtree(session.directory, ignore_errors=True)
            raise
        finally:
            for upload in files:
                await upload.close()

    @app.get(f"{API_PREFIX}/sessions/{{session_id}}/photos")
    def list_photos(session_id: str) -> dict[str, object]:
        session = store.session(session_id)
        return {
            "session_id": session.id,
            "photos": [_photo_payload(session.id, photo) for photo in session.photos.values()],
        }

    def cached_base(session: Session, photo: Photo, *, dimension: int, label: str) -> bytes:
        cache_path = session.directory / "cache" / f"{photo.id}-{label}.jpg"
        if not cache_path.exists():
            image = open_original(photo.original_path, full_resolution=False)
            try:
                payload = encode_image(
                    image, output_format="JPEG", quality=86, max_dimension=dimension
                )
                cache_path.write_bytes(payload)
            finally:
                image.close()
        return cache_path.read_bytes()

    @app.get(f"{API_PREFIX}/sessions/{{session_id}}/photos/{{photo_id}}/thumbnail")
    def thumbnail(session_id: str, photo_id: str) -> Response:
        session, photo = store.photo(session_id, photo_id)
        return Response(cached_base(session, photo, dimension=480, label="thumb"), media_type="image/jpeg")

    @app.get(f"{API_PREFIX}/sessions/{{session_id}}/photos/{{photo_id}}/base-preview")
    def base_preview(session_id: str, photo_id: str) -> Response:
        session, photo = store.photo(session_id, photo_id)
        return Response(cached_base(session, photo, dimension=2048, label="base"), media_type="image/jpeg")

    @app.post(f"{API_PREFIX}/sessions/{{session_id}}/photos/{{photo_id}}/render-preview")
    def render_preview(session_id: str, photo_id: str, request: PreviewRequest) -> Response:
        session, photo = store.photo(session_id, photo_id)
        cache_key = hashlib.sha256(
            json.dumps(request.model_dump(), sort_keys=True).encode("utf-8")
        ).hexdigest()[:20]
        cache_path = session.directory / "cache" / f"{photo.id}-edit-{cache_key}.jpg"
        if not cache_path.exists():
            image = open_original(photo.original_path, full_resolution=False)
            try:
                adjusted = apply_adjustments(image, request.settings)
                try:
                    cache_path.write_bytes(
                        encode_image(
                            adjusted,
                            output_format="JPEG",
                            quality=request.quality,
                            max_dimension=request.max_dimension,
                        )
                    )
                finally:
                    adjusted.close()
            finally:
                image.close()
        return Response(cache_path.read_bytes(), media_type="image/jpeg")

    @app.post(f"{API_PREFIX}/sessions/{{session_id}}/export")
    def export_photos(
        session_id: str,
        request: ExportRequest,
        background_tasks: BackgroundTasks,
    ) -> FileResponse:
        session = store.session(session_id)
        export_dir = store.root / "exports"
        export_dir.mkdir(parents=True, exist_ok=True, mode=0o700)
        zip_path = export_dir / f"edited-photos-{uuid.uuid4().hex}.zip"
        used_names: set[str] = set()
        try:
            with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
                for item in request.photos:
                    _, photo = store.photo(session.id, item.photo_id)
                    image = open_original(photo.original_path, full_resolution=True)
                    try:
                        adjusted = apply_adjustments(image, item.settings)
                        try:
                            output_format = request.format.upper()
                            suffix = ".jpg" if output_format == "JPEG" else ".png"
                            name = _unique_zip_name(item.filename or photo.name, suffix, used_names)
                            archive.writestr(
                                name,
                                encode_image(
                                    adjusted,
                                    output_format=output_format,
                                    quality=request.quality,
                                    max_dimension=request.max_dimension,
                                ),
                            )
                        finally:
                            adjusted.close()
                    finally:
                        image.close()
        except Exception:
            zip_path.unlink(missing_ok=True)
            raise
        background_tasks.add_task(zip_path.unlink, missing_ok=True)
        return FileResponse(
            zip_path,
            media_type="application/zip",
            filename="edited-photos.zip",
            background=background_tasks,
        )

    return app


app = create_app()
