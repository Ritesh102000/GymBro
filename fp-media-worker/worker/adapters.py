from __future__ import annotations

import json
from typing import TYPE_CHECKING, Any, cast

import boto3
import httpx

if TYPE_CHECKING:
    from types_boto3_s3 import S3Client
    from types_boto3_sqs import SQSClient

from worker.config import Settings
from worker.models import MediaResult


class AwsAdapters:
    def __init__(self, config: Settings) -> None:
        self.config = config
        self.s3: S3Client = boto3.client(
            "s3", region_name=config.aws_region, endpoint_url=config.s3_endpoint
        )
        self.sqs: SQSClient = boto3.client(
            "sqs", region_name=config.aws_region, endpoint_url=config.sqs_endpoint
        )

    def receive(self) -> dict[str, Any] | None:
        response = self.sqs.receive_message(
            QueueUrl=self.config.media_queue_url,
            MaxNumberOfMessages=1,
            WaitTimeSeconds=20,
            VisibilityTimeout=60,
        )
        messages = response.get("Messages", [])
        return cast(dict[str, Any], messages[0]) if messages else None

    def acknowledge(self, receipt_handle: str) -> None:
        self.sqs.delete_message(QueueUrl=self.config.media_queue_url, ReceiptHandle=receipt_handle)

    def download(self, key: str) -> bytes:
        response = self.s3.get_object(Bucket=self.config.media_quarantine_bucket, Key=key)
        return response["Body"].read(self.config.max_image_bytes + 1)

    def publish(self, key: str, body: bytes) -> None:
        self.s3.put_object(
            Bucket=self.config.media_published_bucket,
            Key=key,
            Body=body,
            ContentType="image/jpeg",
            Metadata={"pipeline": "deterministic-v1"},
        )

    def report(self, result: MediaResult) -> None:
        with httpx.Client(timeout=10) as client:
            response = client.post(
                str(self.config.backend_result_url),
                headers={"x-media-worker-secret": self.config.media_worker_secret},
                json=json.loads(result.model_dump_json()),
            )
            response.raise_for_status()
