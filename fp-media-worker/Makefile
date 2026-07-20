.PHONY: install check test run
install:
	uv sync --frozen
check:
	uv run ruff check .
	uv run ruff format --check .
	uv run mypy worker
	uv run pytest
test:
	uv run pytest
run:
	uv run python -m worker.main
