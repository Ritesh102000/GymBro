from typing import Any, Literal

from pydantic import BaseModel, Field


class AssistanceRequest(BaseModel):
    request_id: str = Field(min_length=8, max_length=128)
    purpose: str = Field(min_length=2, max_length=64)
    consent: bool
    data: dict[str, Any]


class ResponseMetadata(BaseModel):
    prompt_version: str
    config_version: str = "ai-config-v1"
    redacted_fields: list[str]
    provider: str
    model: str


class ExerciseSuggestion(BaseModel):
    exercise_key: str
    sets: int = Field(ge=1, le=10)
    reps: str
    rest_seconds: int = Field(ge=0, le=600)
    notes: str


class WorkoutSuggestion(BaseModel):
    status: Literal["suggestion", "refused", "incomplete"]
    title: str
    exercises: list[ExerciseSuggestion]
    safety_notes: list[str]
    unsupported_items: list[str]
    requires_trainer_review: Literal[True] = True
    disclaimer: str


class TrainerProfileDraft(BaseModel):
    status: Literal["draft", "refused", "incomplete"]
    headline: str
    bio: str
    supported_fact_fields: list[str]
    requires_review: Literal[True] = True


class SupportGuidance(BaseModel):
    status: Literal["guidance", "escalate", "refused"]
    category: Literal["booking", "payment", "account", "training", "medical", "unknown"]
    answer: str
    escalation_reason: str | None
    confidence: float = Field(ge=0, le=1)
    executed_mutation: Literal[False] = False


class ProgressInsight(BaseModel):
    status: Literal["insight", "insufficient_data", "escalate", "refused"]
    observations: list[str]
    uncertainty: list[str]
    questions_for_trainer: list[str]
    safety_flags: list[str]
    disclaimer: str


class TextSummary(BaseModel):
    status: Literal["summary", "no_content", "refused"]
    summary: str
    themes: list[str]
    safety_flags: list[str]
    preserves_visibility: bool = True


class GatewayResponse(BaseModel):
    result: dict[str, Any]
    metadata: ResponseMetadata
