from functools import lru_cache
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    ai_provider: Literal["fake", "openai"] = "fake"
    openai_api_key: str | None = None
    openai_model: str = "gpt-5.6-sol"
    internal_api_token: str = Field(default="local-internal-token-at-least-32", min_length=24)
    max_requests_per_minute: int = Field(default=30, ge=1, le=600)
    monthly_token_budget: int = Field(default=1_000_000, ge=1)
    request_timeout_seconds: float = Field(default=25, ge=1, le=120)

    @model_validator(mode="after")
    def require_provider_key(self) -> "Settings":
        if self.ai_provider == "openai" and not self.openai_api_key:
            raise ValueError("OPENAI_API_KEY is required when AI_PROVIDER=openai")
        return self


@lru_cache
def settings() -> Settings:
    return Settings()
