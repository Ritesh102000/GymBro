from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class MediaJob(BaseModel):
    version: Literal[1] = 1
    event_id: UUID | None = None
    media_id: UUID
    purpose: str = Field(max_length=64)
    quarantine_ref: str = Field(max_length=512)
    content_type: Literal["image/jpeg", "image/png", "image/webp"]
    size_bytes: int = Field(gt=0, le=10_485_760)
    checksum_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")


class MediaResult(BaseModel):
    media_id: UUID
    status: Literal["ready", "rejected", "quarantined"]
    safe_object_key: str | None = None
    thumbnail_key: str | None = None
    decision_code: str
