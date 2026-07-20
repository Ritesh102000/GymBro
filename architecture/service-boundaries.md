# Service and Repository Boundaries

## Boundary rules

Boundaries exist to make ownership, authorization, data access, deployment, and failure behavior explicit. They are not permission to duplicate domain logic.

- `fp-contracts` owns cross-repository shapes; consumers do not copy them manually.
- Each backend domain owns its persistence and repository interfaces.
- A domain may use another domain's application service/port or a versioned event, never its repository directly.
- Public clients call only public backend/web endpoints. They never call databases, queues, provider-secret APIs, the AI gateway, or media worker.
- Provider integrations sit behind backend/gateway/worker adapters and use fake/sandbox implementations in automated tests.
- Events contain protected record references rather than raw sensitive content.

## Repository responsibilities

| Repository | Owns | Must not own |
|---|---|---|
| `fp-docs` | Intent, decisions, product/safety/privacy documentation | Runtime code or secrets |
| `fp-contracts` | API/event schema and generated artifacts | Business persistence or provider credentials |
| `fp-infra` | Environment/IaC/deployment/observability policy | Application business decisions |
| `fp-backend` | Platform authorization and marketplace system of record | OpenAI SDK/key or Python media internals |
| `fp-ai-gateway` | AI redaction/policy/prompts/evals/provider adapter | User-facing auth/RBAC, booking state, direct public APIs |
| `fp-media-worker` | Quarantine validation and deterministic transformations | Booking authorization, public delivery decisions, OpenAI key |
| `fp-web` | Admin/operations UX and fallback UX | Server-side authorization truth or secrets in bundles |
| `fp-mobile` | Native iOS/Android UX and device integration | Server authority, provider secrets, direct AI calls |
| `fp-analytics` | Governed derived models/metrics | Production transaction writes or unrestricted PII copies |
| `fp-load-tests` | Staging-isolated load/resilience scenarios | Production business data or uncontrolled production load |

## `fp-backend` modular monolith

[ADR 0001](../adr/0001-use-modular-monolith.md) establishes one codebase with separately runnable API, worker, WebSocket, and scheduler entry points.

| Module | Authoritative responsibility |
|---|---|
| `identity` | Cognito adapter, provider-user mapping, platform sessions/devices, roles, account state |
| `users` | Customer profile, preferences, goals, questionnaire and consent references |
| `trainers` | Trainer profile, specializations, levels, languages, portfolio, pricing presentation |
| `verification` | Evidence, assessment, KYC/background status, decisions, badges, appeals |
| `catalog` | Search/filter/ranking/saved/featured read models |
| `scheduling` | Availability, exceptions, slots, holds, buffers, time-zone calculation |
| `booking` | Booking/package lifecycle, cancellation/reschedule/no-show/dispute/session orchestration |
| `payments` | Provider events, orders, commissions, ledger, refunds, invoices, payouts, reconciliation |
| `communication` | Conversations, messages, receipts, attachments/reports, WebSocket delivery |
| `training` | Exercises, plans/versions/assignments, logs, goals, notes, progress/measurements |
| `moderation` | Deterministic rules, AI decision references, risk, blocks/warnings, review/appeal |
| `notifications` | Preferences, templates, delivery intents/adapters/retries |
| `admin` | Admin work queues, configuration, audit views and restricted actions |
| `audit` | Append-only security/business action history and evidence references |

The database can initially be one PostgreSQL instance, but logical schemas and database roles reinforce domain ownership. Cross-domain writes use an application-level orchestration transaction only where the invariant truly spans domains; the owning modules still validate their rules.

## Runtime boundaries

| Runtime | Exposure | Main responsibility | Principal dependencies |
|---|---|---|---|
| Backend API | Public through edge | Authenticated REST, signed webhooks, upload/session token orchestration | PostgreSQL, Redis, S3, internal adapters |
| Backend WebSocket | Public through edge | Authenticated rooms, acknowledgements, realtime references | Redis adapter, authorized backend services |
| Backend worker | Private | Outbox, BullMQ, moderation/payment/notification orchestration | PostgreSQL, Redis, private gateway/providers |
| Backend scheduler | Private | Holds, reconciliation, retention, controlled schedules | PostgreSQL, Redis/providers |
| AI gateway | Private | AI policy, redaction, schemas, prompts, budgets, provider call | OpenAI controlled egress; optional bounded Redis |
| Media worker | Private | SQS media jobs and quarantine-to-safe transformations | SQS, S3, backend result boundary |
| Web | Public | Server-rendered/admin/fallback interface | Public backend API/WebSocket only |

Every runtime eventually requires least-privilege identity, config validation, health/readiness/metrics, structured redacted telemetry, graceful shutdown, resource limits, and default-deny network policy.

## Interaction patterns

### Synchronous HTTP

Use for user-authorized commands/queries, internal AI requests needing an immediate decision, provider APIs, and media upload/session token issuance. Apply explicit timeout, bounded safe retry, circuit breaking where appropriate, correlation context, authentication, and typed errors.

### WebSocket plus REST recovery

WebSocket emits authorized state references and acknowledgements. REST cursor catch-up is authoritative after reconnect, suspension, missed push, or multi-device divergence. Redis enables fanout but is not message history.

### Node-owned asynchronous jobs

BullMQ handles backend-owned work only. PostgreSQL/outbox retains the authoritative intent. Jobs are idempotent and tolerate duplicate delivery and Redis interruption; see [ADR 0004](../adr/0004-use-redis-bullmq.md).

### Cross-language media jobs

SQS/DLQ carries versioned reference-only jobs from backend to Python worker; see [ADR 0006](../adr/0006-use-sqs-for-cross-language-media-jobs.md).

### Domain events

Outbox publication and inbox/deduplication provide at-least-once semantics. Events are immutable past-tense facts with explicit schema versions. See [event model](event-model.md).

## Public/private matrix

- Public: `fp-web`, backend API, backend WebSocket, explicitly verified provider webhook routes.
- Private: backend workers/scheduler, AI gateway, media worker, PostgreSQL, Redis, SQS management, S3 origins.
- Controlled external egress: OpenAI only from AI gateway; payment/video/notification endpoints only from approved backend identities; package/update/telemetry endpoints per policy.
- Direct mobile upload uses short-lived backend-authorized S3 parameters for quarantine only, not general bucket credentials.

## Extraction criteria

A backend module becomes a separate service only with measured evidence of at least one of:

- materially different scaling/resource profile that runtime separation cannot solve;
- availability/blast-radius requirement needing independent failure isolation;
- stable team ownership and release cadence;
- legal/security/data isolation requirement;
- technology requirement incompatible with the monolith.

Extraction needs an ADR covering data ownership/migration, API/events, compatibility, distributed consistency, SLO, security, observability, deployment, cost, rollback, and local development.

## Related decisions

- [ADR 0001: modular monolith](../adr/0001-use-modular-monolith.md)
- [ADR 0002: OpenAI isolation](../adr/0002-isolate-openai-gateway.md)
- [ADR 0003: PostgreSQL](../adr/0003-use-postgresql.md)
- [ADR 0004: Redis/BullMQ](../adr/0004-use-redis-bullmq.md)
- [ADR 0006: SQS media jobs](../adr/0006-use-sqs-for-cross-language-media-jobs.md)
