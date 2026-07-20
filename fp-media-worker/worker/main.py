import json
import logging
import signal

from worker.adapters import AwsAdapters
from worker.config import settings
from worker.image_pipeline import UnsafeImage, process_image
from worker.models import MediaJob, MediaResult

logging.basicConfig(level=logging.INFO, format="%(message)s")
logger = logging.getLogger("fp-media-worker")
stopping = False


def stop(_signum: int, _frame: object) -> None:
    global stopping
    stopping = True


def handle(adapters: AwsAdapters, job: MediaJob) -> MediaResult:
    try:
        raw = adapters.download(job.quarantine_ref)
        processed = process_image(
            raw,
            job.content_type,
            job.checksum_sha256,
            max_bytes=settings().max_image_bytes,
            max_pixels=settings().max_image_pixels,
        )
        safe_key = f"{job.purpose}/{job.media_id}/original.jpg"
        thumbnail_key = f"{job.purpose}/{job.media_id}/thumbnail.jpg"
        adapters.publish(safe_key, processed.normalized)
        adapters.publish(thumbnail_key, processed.thumbnail)
        return MediaResult(
            media_id=job.media_id,
            status="ready",
            safe_object_key=safe_key,
            thumbnail_key=thumbnail_key,
            decision_code=processed.decision_code,
        )
    except UnsafeImage as error:
        return MediaResult(
            media_id=job.media_id,
            status="rejected",
            decision_code=str(error),
        )


def run() -> None:
    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    adapters = AwsAdapters(settings())
    logger.info(json.dumps({"event": "worker.ready"}))
    while not stopping:
        message = adapters.receive()
        if not message:
            continue
        try:
            job = MediaJob.model_validate_json(message["Body"])
            result = handle(adapters, job)
            adapters.report(result)
            adapters.acknowledge(message["ReceiptHandle"])
            logger.info(
                json.dumps(
                    {
                        "event": "media.processed",
                        "media_id": str(job.media_id),
                        "decision": result.decision_code,
                    }
                )
            )
        except Exception as error:
            logger.error(json.dumps({"event": "media.retry", "error_type": type(error).__name__}))
    logger.info(json.dumps({"event": "worker.stopped"}))


if __name__ == "__main__":
    run()
