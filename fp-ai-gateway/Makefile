.PHONY: check run eval
check:
	uv run ruff check .
	uv run ruff format --check .
	uv run mypy app
	uv run pytest
run:
	uv run uvicorn app.main:app --reload --port 8000
eval:
	uv run python evals/run.py
