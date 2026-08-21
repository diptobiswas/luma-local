from __future__ import annotations

import io
import math
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter, ImageOps


def _open_raw(path: Path, *, full_resolution: bool) -> Image.Image:
    try:
        import rawpy
    except ImportError as exc:  # pragma: no cover - exercised only for RAW files
        raise RuntimeError("RAW support requires the rawpy package") from exc

    with rawpy.imread(str(path)) as raw:
        rgb = raw.postprocess(
            use_camera_wb=True,
            no_auto_bright=False,
            half_size=not full_resolution,
            output_bps=8,
        )
    return Image.fromarray(rgb, mode="RGB")


def open_original(path: Path, *, full_resolution: bool = False) -> Image.Image:
    if path.suffix.lower() == ".arw":
        image = _open_raw(path, full_resolution=full_resolution)
    else:
        with Image.open(path) as source:
            image = ImageOps.exif_transpose(source).convert("RGB")
    image.load()
    return image


def validate_original(path: Path) -> None:
    image = open_original(path, full_resolution=False)
    image.close()


def apply_adjustments(image: Image.Image, settings: object) -> Image.Image:
    """Apply deterministic, non-destructive approximations of common photo controls."""
    adjusted = image.convert("RGB")

    crop = getattr(settings, "crop", None)
    if crop is not None:
        image_width, image_height = adjusted.size
        left = min(image_width - 1, math.floor(float(getattr(crop, "x")) * image_width))
        top = min(image_height - 1, math.floor(float(getattr(crop, "y")) * image_height))
        right = min(
            image_width,
            max(
                left + 1,
                math.ceil(
                    (float(getattr(crop, "x")) + float(getattr(crop, "width")))
                    * image_width
                ),
            ),
        )
        bottom = min(
            image_height,
            max(
                top + 1,
                math.ceil(
                    (float(getattr(crop, "y")) + float(getattr(crop, "height")))
                    * image_height
                ),
            ),
        )
        cropped = adjusted.crop((left, top, right, bottom))
        adjusted.close()
        adjusted = cropped

    temperature = float(getattr(settings, "temperature")) / 100.0
    tint = float(getattr(settings, "tint")) / 100.0
    if temperature or tint:
        red, green, blue = adjusted.split()
        red = red.point(lambda value: max(0, min(255, value * (1 + 0.18 * temperature))))
        blue = blue.point(lambda value: max(0, min(255, value * (1 - 0.18 * temperature))))
        green = green.point(lambda value: max(0, min(255, value * (1 + 0.12 * tint))))
        adjusted = Image.merge("RGB", (red, green, blue))

    exposure = float(getattr(settings, "exposure"))
    if exposure:
        adjusted = ImageEnhance.Brightness(adjusted).enhance(2**exposure)

    shadows = float(getattr(settings, "shadows")) / 100.0
    highlights = float(getattr(settings, "highlights")) / 100.0
    blacks = float(getattr(settings, "blacks")) / 100.0
    whites = float(getattr(settings, "whites")) / 100.0
    if shadows or highlights or blacks or whites:
        shadow_gain = 0.35 * shadows + 0.18 * blacks
        highlight_gain = 0.35 * highlights + 0.18 * whites

        def tone(value: int) -> int:
            normalized = value / 255.0
            shadow_weight = (1.0 - normalized) ** 2
            highlight_weight = normalized**2
            result = normalized + shadow_gain * shadow_weight + highlight_gain * highlight_weight
            return max(0, min(255, round(result * 255)))

        adjusted = adjusted.point(tone)

    contrast = float(getattr(settings, "contrast"))
    if contrast:
        adjusted = ImageEnhance.Contrast(adjusted).enhance(max(0.0, 1 + contrast / 100.0))

    saturation = float(getattr(settings, "saturation"))
    vibrance = float(getattr(settings, "vibrance"))
    if saturation or vibrance:
        # Vibrance is intentionally gentler than saturation in this lightweight engine.
        factor = max(0.0, 1 + saturation / 100.0 + vibrance / 200.0)
        adjusted = ImageEnhance.Color(adjusted).enhance(factor)

    clarity = float(getattr(settings, "clarity"))
    if clarity > 0:
        adjusted = adjusted.filter(
            ImageFilter.UnsharpMask(radius=2, percent=round(clarity * 1.5), threshold=3)
        )
    elif clarity < 0:
        adjusted = adjusted.filter(ImageFilter.GaussianBlur(radius=abs(clarity) / 100.0))

    return adjusted


def encode_image(
    image: Image.Image,
    *,
    output_format: str,
    quality: int,
    max_dimension: int | None = None,
) -> bytes:
    rendered = image.copy()
    if max_dimension is not None:
        rendered.thumbnail((max_dimension, max_dimension), Image.Resampling.LANCZOS)

    buffer = io.BytesIO()
    if output_format == "PNG":
        rendered.save(buffer, format="PNG", optimize=True)
    else:
        rendered.save(buffer, format="JPEG", quality=quality, optimize=True)
    rendered.close()
    return buffer.getvalue()
