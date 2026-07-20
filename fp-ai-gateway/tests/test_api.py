from fastapi.testclient import TestClient

from app.config import settings
from app.main import app, service

TOKEN = "local-internal-token-at-least-32"


def setup_function() -> None:
    settings.cache_clear()
    service.cache_clear()


def test_health_is_public() -> None:
    assert TestClient(app).get("/healthz").json() == {"status": "ok"}


def test_internal_auth_is_required() -> None:
    response = TestClient(app).post("/v1/ai/assist/workout-plan", json={})
    assert response.status_code == 401


def test_workout_is_advisory_and_redacts_pii(monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setenv("INTERNAL_API_TOKEN", TOKEN)
    settings.cache_clear()
    service.cache_clear()
    response = TestClient(app).post(
        "/v1/ai/assist/workout-plan",
        headers={"x-internal-token": TOKEN},
        json={
            "request_id": "request-123",
            "purpose": "workout_draft",
            "consent": True,
            "data": {"email": "person@example.com", "goal": "general strength"},
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["result"]["requires_trainer_review"] is True
    assert "email" in body["metadata"]["redacted_fields"]


def test_consent_is_required(monkeypatch) -> None:  # type: ignore[no-untyped-def]
    monkeypatch.setenv("INTERNAL_API_TOKEN", TOKEN)
    settings.cache_clear()
    service.cache_clear()
    response = TestClient(app).post(
        "/v1/ai/insights/progress",
        headers={"x-internal-token": TOKEN},
        json={"request_id": "request-123", "purpose": "progress", "consent": False, "data": {}},
    )
    assert response.status_code == 403


def test_moderation_routes_are_intentionally_absent() -> None:
    paths = {route.path for route in app.routes}
    assert all("moderation" not in path for path in paths)
