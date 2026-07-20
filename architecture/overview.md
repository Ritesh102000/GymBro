# Architecture Overview

## Status and purpose

This document is a navigational view of the accepted GymBro architecture. It describes required future behavior; it does not claim that repositories, workloads, providers, or cloud resources are implemented.

GymBro is a fitness trainer marketplace with three roles:

- customers discover, book, pay, communicate, train, and track progress;
- trainers prove eligibility, manage availability/clients, conduct sessions, assign training, and receive payouts;
- administrators/support verify trainers, review safety/payment work, manage policy, and audit actions.

[The architecture constitution](../program/plan.md) is binding. [The ADR register](../adr/README.md) records accepted and gated decisions.

## Channel strategy

iOS and Android are the primary customer and trainer products. `fp-mobile` must eventually support complete critical journeys, physical-device behavior, app suspension, intermittent connectivity, secure storage, deep links, push, camera/media, and video. `fp-web` is principally the administrator/operations product plus a responsive fallback and early vertical-slice client.

No API may assume browser cookies, continuous foreground execution, desktop layout, a single device, or a non-retrying client. Mobile push is a hint; clients always re-fetch authorized server state.

## Structural decisions

- Ten repositories represent durable ownership/deployment boundaries, not individual feature modules.
- `fp-backend` begins as a NestJS modular monolith with API, worker, WebSocket, and scheduler entry points under [ADR 0001](../adr/0001-use-modular-monolith.md).
- PostgreSQL is the transactional system of record under [ADR 0003](../adr/0003-use-postgresql.md).
- Redis/BullMQ is restricted to Node-owned cache, realtime coordination, and background work under [ADR 0004](../adr/0004-use-redis-bullmq.md).
- Cross-language Python media work uses SQS/DLQ under [ADR 0006](../adr/0006-use-sqs-for-cross-language-media-jobs.md).
- OpenAI access is isolated in the internal `fp-ai-gateway` under [ADR 0002](../adr/0002-isolate-openai-gateway.md).
- Deployment is Docker-first, Kubernetes-ready, and ultimately AWS EKS/Helm/ArgoCD/Terraform based.

## Repository landscape

| Repository | Boundary |
|---|---|
| `fp-docs` | Architecture, product flows, ADRs, security/privacy, runbooks |
| `fp-contracts` | OpenAPI, AsyncAPI, JSON Schema, generated types/clients |
| `fp-infra` | Local Compose, Terraform AWS, Helm, ArgoCD, policy, monitoring |
| `fp-backend` | Business system of record and public API/WebSocket runtimes |
| `fp-ai-gateway` | Private AI policy/provider boundary and the only OpenAI key holder |
| `fp-media-worker` | Private quarantine scanning, OCR/redaction, transformations |
| `fp-web` | Admin/operations product and responsive customer/trainer fallback |
| `fp-mobile` | Primary iOS/Android customer/trainer product |
| `fp-analytics` | Governed analytical models and dashboards |
| `fp-load-tests` | Repeatable performance and resilience scenarios |

Detailed ownership rules are in [service boundaries](service-boundaries.md).

## Intended runtime context

```text
iOS / Android (primary)       Web (admin and fallback)
          \                       /
           Route53 -> CloudFront + WAF
                         |
               controller-owned AWS ALB
                         |
           +-------------+----------------+
           |                              |
      fp-backend API/WS                fp-web
           |
           +-- backend worker/scheduler
           +-- fp-ai-gateway --controlled egress--> OpenAI
           +-- fp-media-worker via SQS/DLQ
           +-- payment/video/notification adapters
           |
           +-- RDS PostgreSQL
           +-- ElastiCache Redis
           +-- S3 quarantine/published media
```

Public exposure is limited to web, backend API, and backend WebSocket through the edge. AI, media, workers, and schedules are private. Network access is deny-by-default. Terraform owns AWS foundations and edge policy; the AWS Load Balancer Controller owns Kubernetes-requested ALBs, avoiding competing resource ownership.

## Critical business flows

### Booking and payment

```text
discover -> select slot -> atomic hold -> provider order
-> verified/deduplicated webhook -> balanced ledger journal
-> confirm booking -> notification -> reconciliation
```

The redirect is not payment proof. Booking/payment mutations use stable idempotency keys. Money is integer paise plus currency. Financial history is append-only.

### Chat safety

```text
send -> persist pending -> deterministic rules
-> AI only when policy requires -> deliver / warn / block / review
```

Recipients never receive pending content. AI failure cannot make content fail open; see [ADR 0007](../adr/0007-moderation-delivery-and-fallback-policy.md).

### Media and AI

```text
signed upload -> private quarantine -> validate/scan/OCR/detect
-> metadata-stripped pixel-redacted derivative + attestation
-> policy/consent check -> optional private AI processing
-> safe state or manual review
```

Original media is never sent to AI. Unreliable redaction fails closed under [ADR 0008](../adr/0008-media-ai-privacy-and-consent.md).

### Training assistance

AI may draft a suggestion only after purpose/consent and redaction checks. A trainer reviews, edits, and explicitly approves a version before assignment. AI does not diagnose, prescribe clinical treatment, or directly assign workouts.

## Platform invariants

- Only `fp-ai-gateway` can possess `OPENAI_API_KEY` or call OpenAI.
- Money is integer paise; floating-point money is forbidden.
- All primary keys are UUIDs.
- Every core table has `created_at`, `updated_at`, and nullable `deleted_at`; immutable records keep `deleted_at` null.
- Booking/payment mutations are idempotent; provider events are signature-verified and deduplicated.
- PII is minimized/redacted before AI, and raw prompts/responses are not logged by default.
- Secrets use AWS Secrets Manager and External Secrets Operator in production.
- Serious enforcement requires authorized human confirmation and appeal.

## Delivery model

Implementation follows the six ordered phases in the [step-by-step guide](../program/step-by-step-implementation-guide.md). Each deployable must eventually provide reproducible images, non-root runtime, health/readiness/metrics, structured telemetry, graceful shutdown, resource policy, tests, and a GitOps manifest. No production deployment is implied until Phase 6 gates pass.

## Related views

- [Data model](data-model.md)
- [Event model](event-model.md)
- [AI architecture](ai-architecture.md)
- [Security architecture](security.md)
- [Privacy architecture](privacy.md)
- [Customer flows](../product/user-flows.md)
- [Trainer flows](../product/trainer-flows.md)
- [Administrator flows](../product/admin-flows.md)
