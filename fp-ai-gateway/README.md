# fp-ai-gateway

The only GymBro repository permitted to hold `OPENAI_API_KEY`. It provides internal, typed AI
assistance for workout drafts, trainer profiles, support, progress insights, and summaries. The
backend, web app, and mobile apps never call OpenAI directly.

AI moderation is deliberately not implemented in this milestone. No text-moderation or
image-moderation route exists. Deterministic contact safety remains in backend/media code.

Local development defaults to a deterministic fake provider and therefore needs no API key:

```bash
uv sync
make check
make eval
make run
```

Set `AI_PROVIDER=openai` only in an authorized environment with the secret injected at runtime.
Every request is PII-redacted before provider processing, produces structured output, carries
prompt/config metadata, and remains advisory. Workout output requires trainer review and all
wellness content states that it is not medical advice.
