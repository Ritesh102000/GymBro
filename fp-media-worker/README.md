# fp-media-worker

Private Python worker for GymBro media. Original uploads remain in the quarantine bucket. The
worker verifies bytes and MIME, blocks decompression bombs, strips EXIF, creates deterministic
private variants, scans OCR/QR contact indicators, and promotes only safe output. It never calls
OpenAI; AI moderation is intentionally deferred.

```bash
uv sync
make check
docker build -t fp-media-worker:local .
```

The worker receives reference-only `media.uploaded` jobs. Logs contain IDs and decision codes,
never raw OCR text, credentials, signed URLs, or image bytes.
