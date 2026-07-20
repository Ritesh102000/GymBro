from fastapi import HTTPException
from pydantic import BaseModel

from app.config import Settings
from app.prompts import prompt
from app.provider import FakeProvider, OpenAIProvider, Provider
from app.redaction import redact
from app.schemas import AssistanceRequest, GatewayResponse, ResponseMetadata


class AssistanceService:
    def __init__(self, config: Settings) -> None:
        self.provider: Provider = (
            OpenAIProvider(config) if config.ai_provider == "openai" else FakeProvider()
        )

    def run(
        self, feature: str, schema: type[BaseModel], request: AssistanceRequest
    ) -> GatewayResponse:
        if not request.consent:
            raise HTTPException(status_code=403, detail={"code": "AI_CONSENT_REQUIRED"})
        rendered = prompt(feature)
        redacted = redact(request.data)
        output = self.provider.generate(schema, rendered.instructions, redacted.value)
        return GatewayResponse(
            result=output.model_dump(mode="json"),
            metadata=ResponseMetadata(
                prompt_version=rendered.version,
                redacted_fields=list(redacted.fields),
                provider=self.provider.name,
                model=self.provider.model,
            ),
        )
