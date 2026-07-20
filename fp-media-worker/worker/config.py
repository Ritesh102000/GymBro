from functools import lru_cache

from pydantic import AnyHttpUrl, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    aws_region: str = "ap-south-1"
    s3_endpoint: str | None = None
    sqs_endpoint: str | None = None
    media_queue_url: str
    media_quarantine_bucket: str = "fp-quarantine"
    media_published_bucket: str = "fp-published"
    backend_result_url: AnyHttpUrl
    media_worker_secret: str = Field(min_length=16)
    max_image_bytes: int = Field(default=10_485_760, ge=1)
    max_image_pixels: int = Field(default=40_000_000, ge=1)


@lru_cache
def settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
