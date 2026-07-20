import hmac
from functools import lru_cache

from fastapi import Depends, FastAPI, Header, HTTPException

from app.config import Settings, settings
from app.schemas import (
    AssistanceRequest,
    GatewayResponse,
    ProgressInsight,
    SupportGuidance,
    TextSummary,
    TrainerProfileDraft,
    WorkoutSuggestion,
)
from app.service import AssistanceService

app = FastAPI(title="GymBro AI Gateway", version="0.1.0", docs_url=None, redoc_url=None)


@lru_cache
def service() -> AssistanceService:
    return AssistanceService(settings())


def internal_auth(
    x_internal_token: str | None = Header(default=None),
    config: Settings = Depends(settings),
) -> None:
    if not x_internal_token or not hmac.compare_digest(x_internal_token, config.internal_api_token):
        raise HTTPException(status_code=401, detail={"code": "INTERNAL_AUTH_REQUIRED"})


@app.get("/healthz")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post(
    "/v1/ai/assist/workout-plan",
    response_model=GatewayResponse,
    dependencies=[Depends(internal_auth)],
)
def workout(request: AssistanceRequest) -> GatewayResponse:
    return service().run("workout", WorkoutSuggestion, request)


@app.post(
    "/v1/ai/assist/trainer-profile",
    response_model=GatewayResponse,
    dependencies=[Depends(internal_auth)],
)
def profile(request: AssistanceRequest) -> GatewayResponse:
    return service().run("profile", TrainerProfileDraft, request)


@app.post(
    "/v1/ai/assist/client-support",
    response_model=GatewayResponse,
    dependencies=[Depends(internal_auth)],
)
def support(request: AssistanceRequest) -> GatewayResponse:
    return service().run("support", SupportGuidance, request)


@app.post(
    "/v1/ai/insights/progress",
    response_model=GatewayResponse,
    dependencies=[Depends(internal_auth)],
)
def progress(request: AssistanceRequest) -> GatewayResponse:
    return service().run("progress", ProgressInsight, request)


@app.post(
    "/v1/ai/summarize/session-notes",
    response_model=GatewayResponse,
    dependencies=[Depends(internal_auth)],
)
def session_summary(request: AssistanceRequest) -> GatewayResponse:
    return service().run("session_summary", TextSummary, request)


@app.post(
    "/v1/ai/summarize/reviews",
    response_model=GatewayResponse,
    dependencies=[Depends(internal_auth)],
)
def review_summary(request: AssistanceRequest) -> GatewayResponse:
    return service().run("review_summary", TextSummary, request)
