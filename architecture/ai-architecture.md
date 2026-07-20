# AI Architecture and Safety Boundary

## Purpose and status

GymBro intends to use AI for bounded moderation, drafting, insights, and summarization. AI remains advisory/policy-constrained and is not represented as implemented. [ADR 0002](../adr/0002-isolate-openai-gateway.md) makes `fp-ai-gateway` the sole OpenAI boundary.

## Capability inventory

The private gateway contract is expected to expose:

- text and image moderation;
- workout-plan assistance;
- trainer-profile assistance;
- client-support assistance;
- progress insights;
- session-note summaries;
- review summaries.

Every capability needs an authorized backend orchestration endpoint before a product client can use it. Mobile/web never call the gateway or OpenAI directly. Public contracts do not couple to model names.

## Request path

```text
iOS/Android/Web
-> authenticated fp-backend operation
-> resource authorization + purpose/consent check
-> deterministic minimization/rules
-> private authenticated fp-ai-gateway request
-> gateway authorization + redaction + budget/policy
-> OpenAI Responses API with structured output
-> schema/safety/post-policy validation
-> backend-owned audit/state/action
-> minimized authorized response
```

The gateway is not a transparent proxy. It rejects unknown callers/purposes, oversized input, missing/invalid consent, prohibited content classes, invalid image attestations, and schema-incompatible provider output.

## Key and network isolation

- `OPENAI_API_KEY` exists only in the gateway runtime secret material.
- The key never appears in Git, `.env.example` values, images, manifests, CI preview artifacts, telemetry, mobile/web bundles, or other pods.
- Only the gateway workload identity can read the OpenAI secret.
- Controlled egress permits OpenAI only from gateway pods.
- Secret/dependency/image/manifest/network tests prove isolation continuously.

## Text privacy and consent

Backend sends purpose, authorized record references, consent version/state where required, language/context, and minimized text. The gateway deterministically redacts phone, email, UPI, postal address, government/payment identifiers, exact location, and optional names before any provider request. It reports categories/counts, not raw values.

Nonessential AI is blocked without valid consent. Safety-critical deterministic controls can operate under their documented lawful/policy basis without silently expanding AI processing. Raw prompts/responses are not logged by default.

## Image privacy

The gateway accepts no original/quarantine image. It accepts only a metadata-stripped, pixel-redacted derivative with a valid media-worker attestation and current purpose/consent. Hash mismatch, stale/missing attestation, withdrawn consent, or unreliable redaction fails closed. See [ADR 0008](../adr/0008-media-ai-privacy-and-consent.md).

## Provider wrapper and outputs

The future gateway wrapper must use:

- the OpenAI Responses API for new work;
- code-versioned typed prompt builders;
- Pydantic-backed Structured Outputs;
- explicit request deadline and safe bounded retry;
- refusal, incomplete, timeout, rate-limit, malformed, and provider-error handling;
- `store: false` by default unless separately approved;
- a privacy-preserving hashed safety identifier where appropriate;
- feature-specific model/config selection based on recorded evaluation;
- token, concurrency, rate, and monthly budget enforcement.

No consumer may parse arbitrary provider prose into authoritative state. Provider/model replacement occurs behind the wrapper and evaluation gate.

## Safety policy

AI must not be presented as diagnosing disease, treating a medical condition, prescribing medication/steroids/unsafe supplements, creating clinical diets, or providing unqualified physiotherapy. Serious enforcement remains human-confirmed and appealable.

Workout/progress/support suggestions carry meaning equivalent to:

> AI-generated suggestion. A qualified trainer must review it before use. It is not medical advice. Stop exercise and seek appropriate professional help if symptoms or pain occur.

Exact localized copy requires product/legal review. AI-drafted workouts remain drafts until a trainer reviews, edits if needed, approves, and explicitly publishes/assigns a version.

## Failure and fallback

| Failure | Required behavior |
|---|---|
| Timeout/rate limit/provider outage | Categorized error; bounded safe retry/circuit; no direct-provider bypass |
| Budget exhausted | Disable noncritical assistance; keep deterministic safety paths; apply moderation policy |
| Invalid/refused/incomplete output | Do not expose as valid structured result; retry/fallback/review by capability |
| Missing consent/purpose | Reject nonessential processing |
| Redaction/attestation uncertainty | Do not call provider; quarantine/manual deterministic path |
| Chat decision requiring unavailable AI | Keep message pending/review-required; never auto-deliver |
| Workout assistance unavailable | Preserve trainer-authored workflow; never auto-assign |

[ADR 0007](../adr/0007-moderation-delivery-and-fallback-policy.md) controls chat delivery.

## Prompt, model, and evaluation governance

Prompts/builders are code-reviewed, versioned, testable, and deployed progressively. Each feature pins a model configuration only after golden-set measurement for quality, safety, multilingual behavior, injection resistance, schema adherence, refusal, latency, and cost. Evaluation datasets must be authorized, minimized, versioned, and protected from training/test leakage.

Release gates cover contact detection, medical boundaries, exercise safety, review-summary faithfulness, PII redaction, image attestation, adversarial/prompt injection, and deterministic behavior under provider failures. Record prompt/config version and evaluation evidence for rollback.

## Telemetry and audit

Allowed default metadata includes request/correlation ID, feature/purpose, prompt/config version, latency, provider outcome, refusal/error class, token/cost estimate, redaction categories/counts, and policy action. Disallowed default telemetry includes raw prompt/response, raw image, health narrative, chat text, contact details, credential, or stable directly identifying safety ID.

Dashboards and alerts cover latency/error/refusal/schema failure, budget/token cost, circuit state, moderation disagreement/appeals, and redaction anomalies without PII labels.

## Related documents

- [Privacy architecture](privacy.md)
- [Security architecture](security.md)
- [Event model](event-model.md)
- [ADR 0002](../adr/0002-isolate-openai-gateway.md)
- [ADR 0007](../adr/0007-moderation-delivery-and-fallback-policy.md)
- [ADR 0008](../adr/0008-media-ai-privacy-and-consent.md)
