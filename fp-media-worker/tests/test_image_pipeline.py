import hashlib
import io

import pytest
from PIL import Image

from worker.image_pipeline import UnsafeImage, process_image


def image_bytes() -> bytes:
    output = io.BytesIO()
    exif = Image.Exif()
    exif[0x010E] = "location-secret"
    Image.new("RGB", (80, 60), "#8edb63").save(output, "PNG", exif=exif)
    return output.getvalue()


def test_image_is_normalized_without_metadata(monkeypatch: pytest.MonkeyPatch) -> None:
    raw = image_bytes()
    monkeypatch.setattr("worker.image_pipeline.pytesseract.image_to_string", lambda *_a, **_k: "")
    monkeypatch.setattr("worker.image_pipeline.decode_barcodes", lambda *_a, **_k: [])
    result = process_image(
        raw, "image/png", hashlib.sha256(raw).hexdigest(), max_bytes=100_000, max_pixels=10_000
    )
    with Image.open(io.BytesIO(result.normalized)) as normalized:
        assert normalized.format == "JPEG"
        assert normalized.getexif() == {}


def test_checksum_mismatch_is_rejected() -> None:
    with pytest.raises(UnsafeImage, match="CHECKSUM_MISMATCH"):
        process_image(image_bytes(), "image/png", "0" * 64, max_bytes=100_000, max_pixels=10_000)
