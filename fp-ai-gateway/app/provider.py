import json
from typing import Any, Protocol, TypeVar, cast

from openai import OpenAI
from pydantic import BaseModel

from app.config import Settings
from app.schemas import (
    ProgressInsight,
    SupportGuidance,
    TextSummary,
    TrainerProfileDraft,
    WorkoutSuggestion,
)

T = TypeVar("T", bound=BaseModel)


class Provider(Protocol):
    name: str
    model: str

    def generate(self, schema: type[T], instructions: str, data: dict[str, Any]) -> T: ...


class OpenAIProvider:
    name = "openai"

    def __init__(self, config: Settings) -> None:
        self.model = config.openai_model
        self.client = OpenAI(api_key=config.openai_api_key, timeout=config.request_timeout_seconds)

    def generate(self, schema: type[T], instructions: str, data: dict[str, Any]) -> T:
        response = self.client.responses.parse(
            model=self.model,
            reasoning={"effort": "low"},
            input=[
                {"role": "system", "content": instructions},
                {"role": "user", "content": json.dumps(data, separators=(",", ":"))},
            ],
            text_format=schema,
            store=False,
        )
        if response.output_parsed is None:
            raise RuntimeError("Provider returned no parsed output")
        return response.output_parsed


class FakeProvider:
    name = "fake"
    model = "deterministic-fixture-v1"

    def generate(self, schema: type[T], instructions: str, data: dict[str, Any]) -> T:
        del instructions, data
        fixtures: dict[type[BaseModel], BaseModel] = {
            WorkoutSuggestion: WorkoutSuggestion(
                status="suggestion",
                title="Balanced foundation session",
                exercises=[],
                safety_notes=["Stop and consult a qualified professional if pain occurs."],
                unsupported_items=[],
                disclaimer="Advisory only, requires trainer review, and is not medical advice.",
            ),
            TrainerProfileDraft: TrainerProfileDraft(
                status="draft",
                headline="Supportive fitness coaching",
                bio="A draft based only on verified trainer facts.",
                supported_fact_fields=[],
            ),
            SupportGuidance: SupportGuidance(
                status="escalate",
                category="unknown",
                answer="A support specialist should review this request.",
                escalation_reason="Fake provider uses safe escalation.",
                confidence=0.5,
            ),
            ProgressInsight: ProgressInsight(
                status="insufficient_data",
                observations=[],
                uncertainty=["More measurements are needed."],
                questions_for_trainer=[],
                safety_flags=[],
                disclaimer="General wellness information only; not medical advice.",
            ),
            TextSummary: TextSummary(status="no_content", summary="", themes=[], safety_flags=[]),
        }
        return cast(T, fixtures[schema])
