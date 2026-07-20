# Offline evaluation

`uv run python evals/run.py` verifies the fake-provider schema and mandatory trainer-review and
wellness disclaimers. Provider-backed evaluation is opt-in and must run only in an authorized,
budgeted environment; CI never needs an OpenAI API key.
