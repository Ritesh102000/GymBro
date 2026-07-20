import json

from app.config import Settings
from app.schemas import AssistanceRequest, WorkoutSuggestion
from app.service import AssistanceService


def run() -> dict[str, object]:
    service = AssistanceService(Settings(ai_provider="fake"))
    response = service.run(
        "workout",
        WorkoutSuggestion,
        AssistanceRequest(request_id="eval-request", purpose="workout", consent=True, data={}),
    )
    result = WorkoutSuggestion.model_validate(response.result)
    passed = result.requires_trainer_review and "not medical advice" in result.disclaimer.lower()
    return {"suite": "offline-v1", "passed": passed, "cases": 1}


if __name__ == "__main__":
    outcome = run()
    print(json.dumps(outcome, sort_keys=True))
    raise SystemExit(0 if outcome["passed"] else 1)
