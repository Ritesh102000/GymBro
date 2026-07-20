# Security policy

Report vulnerabilities privately to the repository security contacts; do not open a public issue containing exploit details, credentials, tokens, PII, or health information.

Secrets belong in AWS Secrets Manager and are synchronized by External Secrets Operator in production. Local `.env` files are ignored. Sample values must be non-production placeholders. The AI provider credential is forbidden in this repository and exists only in `fp-ai-gateway`.

Security-sensitive changes require tests for authentication, authorization, ownership, replay, redaction, and audit behavior. Never log request bodies on identity/privacy endpoints.
