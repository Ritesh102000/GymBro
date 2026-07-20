import hashlib
import io
from dataclasses import dataclass
from typing import Any

import pytesseract  # type: ignore[import-untyped]
from PIL import Image, ImageOps, UnidentifiedImageError

from worker.security import scan_text


class UnsafeImage(ValueError):
    pass


@dataclass(frozen=True)
class ProcessedImage:
    normalized: bytes
    thumbnail: bytes
    normalized_sha256: str
    decision_code: str


def decode_barcodes(image: Image.Image) -> list[Any]:
    # Import lazily so checksum and metadata-only validation can still run in
    # developer environments where the optional native zbar library is absent.
    from pyzbar.pyzbar import decode  # type: ignore[import-untyped]

    return list(decode(image))


def process_image(
    raw: bytes,
    declared_type: str,
    expected_sha256: str,
    *,
    max_bytes: int,
    max_pixels: int,
) -> ProcessedImage:
    if len(raw) > max_bytes:
        raise UnsafeImage("SIZE_LIMIT")
    if hashlib.sha256(raw).hexdigest() != expected_sha256:
        raise UnsafeImage("CHECKSUM_MISMATCH")
    Image.MAX_IMAGE_PIXELS = max_pixels
    try:
        with Image.open(io.BytesIO(raw)) as source:
            source.verify()
        with Image.open(io.BytesIO(raw)) as source:
            expected_format = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}[
                declared_type
            ]
            if source.format != expected_format:
                raise UnsafeImage("MIME_MISMATCH")
            if source.width * source.height > max_pixels:
                raise UnsafeImage("PIXEL_LIMIT")
            image = ImageOps.exif_transpose(source).convert("RGB")
            ocr_text = pytesseract.image_to_string(image, timeout=10)
            findings = scan_text(ocr_text)
            if findings.categories:
                raise UnsafeImage("CONTACT_TEXT_DETECTED")
            if decode_barcodes(image):
                raise UnsafeImage("BARCODE_DETECTED")
            normalized = _jpeg(image, 88)
            thumbnail_image = image.copy()
            thumbnail_image.thumbnail((512, 512), Image.Resampling.LANCZOS)
            thumbnail = _jpeg(thumbnail_image, 82)
    except (Image.DecompressionBombError, UnidentifiedImageError, OSError) as error:
        raise UnsafeImage("INVALID_IMAGE") from error
    return ProcessedImage(
        normalized=normalized,
        thumbnail=thumbnail,
        normalized_sha256=hashlib.sha256(normalized).hexdigest(),
        decision_code="SAFE_DETERMINISTIC",
    )


def _jpeg(image: Image.Image, quality: int) -> bytes:
    output = io.BytesIO()
    image.save(output, format="JPEG", quality=quality, optimize=True, exif=b"")
    return output.getvalue()
