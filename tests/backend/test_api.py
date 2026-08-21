from __future__ import annotations

import io
import zipfile

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend.main import create_app


def image_bytes(image_format: str, color: tuple[int, int, int]) -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (80, 60), color).save(buffer, format=image_format)
    return buffer.getvalue()


def quadrant_image_bytes() -> bytes:
    image = Image.new("RGB", (80, 60))
    image.paste((255, 0, 0), (0, 0, 40, 30))
    image.paste((0, 255, 0), (40, 0, 80, 30))
    image.paste((0, 0, 255), (0, 30, 40, 60))
    image.paste((255, 255, 0), (40, 30, 80, 60))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    image.close()
    return buffer.getvalue()


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path / "data")) as test_client:
        yield test_client


def import_fixture(client: TestClient):
    response = client.post(
        "/api/import",
        files=[
            ("files", ("first.jpg", image_bytes("JPEG", (210, 60, 20)), "image/jpeg")),
            ("files", ("second.png", image_bytes("PNG", (10, 80, 220)), "image/png")),
        ],
    )
    assert response.status_code == 201
    return response.json()


def test_health_and_localhost_cors(client: TestClient):
    response = client.get("/api/health", headers={"Origin": "http://localhost:3000"})
    assert response.json() == {"status": "ok"}
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"

    blocked = client.get("/api/health", headers={"Origin": "https://example.com"})
    assert "access-control-allow-origin" not in blocked.headers


def test_import_list_and_derived_images_leave_original_unchanged(client: TestClient, tmp_path):
    imported = import_fixture(client)
    session_id = imported["session_id"]
    first = imported["photos"][0]
    store = client.app.state.store
    original = store.photo(session_id, first["id"])[1].original_path
    original_bytes = original.read_bytes()

    listing = client.get(f"/api/sessions/{session_id}/photos")
    assert listing.status_code == 200
    assert [photo["name"] for photo in listing.json()["photos"]] == ["first.jpg", "second.png"]

    thumbnail = client.get(first["thumbnail_url"])
    base = client.get(first["base_preview_url"])
    rendered = client.post(
        f"/api/sessions/{session_id}/photos/{first['id']}/render-preview",
        json={"settings": {"exposure": 1, "temperature": 25, "clarity": 20}},
    )
    assert thumbnail.status_code == base.status_code == rendered.status_code == 200
    for response in (thumbnail, base, rendered):
        assert response.headers["content-type"] == "image/jpeg"
        with Image.open(io.BytesIO(response.content)) as image:
            assert image.size == (80, 60)
            image.verify()
    assert original.read_bytes() == original_bytes


def test_crop_renders_expected_dimensions_and_content_without_changing_original(client: TestClient):
    response = client.post(
        "/api/import",
        files=[("files", ("quadrants.png", quadrant_image_bytes(), "image/png"))],
    )
    assert response.status_code == 201
    imported = response.json()
    session_id = imported["session_id"]
    photo = imported["photos"][0]
    original = client.app.state.store.photo(session_id, photo["id"])[1].original_path
    original_bytes = original.read_bytes()

    rendered = client.post(
        f"/api/sessions/{session_id}/photos/{photo['id']}/render-preview",
        json={"settings": {"crop": {"x": 0.5, "y": 0, "width": 0.5, "height": 0.5}}},
    )

    assert rendered.status_code == 200
    with Image.open(io.BytesIO(rendered.content)) as image:
        assert image.size == (40, 30)
        red, green, blue = image.getpixel((20, 15))
        assert green > 240
        assert red < 20
        assert blue < 20
    assert original.read_bytes() == original_bytes


def test_export_selected_photos_as_zip_with_unique_safe_names(client: TestClient):
    imported = import_fixture(client)
    session_id = imported["session_id"]
    photos = imported["photos"]
    response = client.post(
        f"/api/sessions/{session_id}/export",
        json={
            "photos": [
                {"photo_id": photos[0]["id"], "filename": "edited"},
                {"photo_id": photos[1]["id"], "filename": "edited"},
            ],
            "format": "png",
            "max_dimension": 64,
        },
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/zip"
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        assert archive.namelist() == ["edited.png", "edited-2.png"]
        for name in archive.namelist():
            with Image.open(io.BytesIO(archive.read(name))) as image:
                assert image.format == "PNG"
                assert max(image.size) <= 64


def test_export_applies_each_photos_crop(client: TestClient):
    imported = import_fixture(client)
    session_id = imported["session_id"]
    photos = imported["photos"]
    originals = [
        client.app.state.store.photo(session_id, photo["id"])[1].original_path
        for photo in photos
    ]
    original_bytes = [original.read_bytes() for original in originals]
    response = client.post(
        f"/api/sessions/{session_id}/export",
        json={
            "photos": [
                {
                    "photo_id": photos[0]["id"],
                    "filename": "wide",
                    "settings": {"crop": {"x": 0.25, "y": 0, "width": 0.5, "height": 1}},
                },
                {
                    "photo_id": photos[1]["id"],
                    "filename": "short",
                    "settings": {"crop": {"x": 0, "y": 0.5, "width": 1, "height": 0.5}},
                },
            ],
            "format": "png",
        },
    )

    assert response.status_code == 200
    with zipfile.ZipFile(io.BytesIO(response.content)) as archive:
        with Image.open(io.BytesIO(archive.read("wide.png"))) as wide:
            assert wide.size == (40, 60)
        with Image.open(io.BytesIO(archive.read("short.png"))) as short:
            assert short.size == (80, 30)
    assert [original.read_bytes() for original in originals] == original_bytes


@pytest.mark.parametrize(
    ("filename", "payload", "expected_status"),
    [
        ("../escape.jpg", b"not-an-image", 400),
        ("notes.txt", b"not-an-image", 415),
        ("fake.jpg", b"not-an-image", 422),
    ],
)
def test_import_rejects_unsafe_unsupported_or_invalid_files(
    client: TestClient, filename: str, payload: bytes, expected_status: int
):
    response = client.post("/api/import", files=[("files", (filename, payload))])
    assert response.status_code == expected_status
    assert client.app.state.store.sessions == {}


def test_ids_and_settings_are_validated(client: TestClient):
    assert client.get("/api/sessions/not-an-id/photos").status_code == 404

    imported = import_fixture(client)
    session_id = imported["session_id"]
    photo_id = imported["photos"][0]["id"]
    invalid = client.post(
        f"/api/sessions/{session_id}/photos/{photo_id}/render-preview",
        json={"settings": {"exposure": 99}},
    )
    assert invalid.status_code == 422


@pytest.mark.parametrize(
    "crop",
    [
        {},
        {"x": -0.01, "y": 0, "width": 0.5, "height": 0.5},
        {"x": 0, "y": 0, "width": 0, "height": 0.5},
        {"x": 0.75, "y": 0, "width": 0.5, "height": 0.5},
        {"x": 0, "y": 0.8, "width": 0.5, "height": 0.3},
        {"x": 0, "y": 0, "width": 0.5, "height": 0.5, "unexpected": True},
        {"x": "NaN", "y": 0, "width": 0.5, "height": 0.5},
    ],
)
def test_crop_settings_reject_malformed_or_out_of_bounds_rectangles(
    client: TestClient, crop: dict[str, object]
):
    imported = import_fixture(client)
    session_id = imported["session_id"]
    photo_id = imported["photos"][0]["id"]

    response = client.post(
        f"/api/sessions/{session_id}/photos/{photo_id}/render-preview",
        json={"settings": {"crop": crop}},
    )

    assert response.status_code == 422


def test_tiny_valid_crop_rounds_to_at_least_one_bounded_pixel(client: TestClient):
    imported = import_fixture(client)
    session_id = imported["session_id"]
    photo_id = imported["photos"][0]["id"]

    response = client.post(
        f"/api/sessions/{session_id}/photos/{photo_id}/render-preview",
        json={
            "settings": {
                "crop": {"x": 0.999, "y": 0.999, "width": 0.001, "height": 0.001}
            }
        },
    )

    assert response.status_code == 200
    with Image.open(io.BytesIO(response.content)) as image:
        assert image.size == (1, 1)


def test_import_enforces_streaming_size_limit(client: TestClient, monkeypatch):
    monkeypatch.setenv("ARW_STUDIO_MAX_FILE_BYTES", "32")
    response = client.post(
        "/api/import",
        files=[("files", ("large.png", image_bytes("PNG", (1, 2, 3)), "image/png"))],
    )
    assert response.status_code == 413
    assert client.app.state.store.sessions == {}
