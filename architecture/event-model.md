# Event and Asynchronous Processing Model

## Principles

Events are immutable past-tense facts. Commands remain explicit application/API/job requests and must not be disguised as events. Delivery is at-least-once; exactly-once assumptions are prohibited.

`fp-contracts` will own AsyncAPI and JSON Schema definitions. This document describes the required semantics before those files exist.

## Versioned envelope

Every event must include:

| Field | Purpose |
|---|---|
| `event_id` | Globally unique UUID used for deduplication |
| `event_type` | Stable past-tense fact name, such as `booking.created` |
| `schema_version` | Payload/envelope compatibility version |
| `aggregate_type` / `aggregate_id` | Owning record and UUID |
| `aggregate_version` | Ordering/conflict context for one aggregate |
| `occurred_at` | UTC fact time |
| `producer` | Authoritative producing module/runtime |
| `correlation_id` | End-to-end request/business flow linkage |
| `causation_id` | Command/event that caused this fact |
| `payload` | Minimal schema-validated references and non-sensitive facts |
| `trace_context` | Approved W3C trace linkage without credentials/PII |

Retry/transport metadata is not trusted as business payload. Consumers validate event type/version and reject unsupported schema safely.

## Data minimization

Events must not contain credentials, access/refresh tokens, OTPs, payment credentials, government identifiers, raw health questionnaires, full chat messages, image bytes, signed URLs, or raw AI prompts/responses. Prefer protected record IDs, state, reason/category codes, policy version, and safe derived totals.

Privacy deletion propagation uses a PII-free tombstone with subject reference/token, scope, request version, legal-hold disposition, and correlation—not copied subject data.

## Transactional publication

The producing backend transaction writes domain state and an outbox row together. A publisher claims rows safely, publishes, records attempt/result, and retries with bounded backoff. Publication acknowledgement does not delete immutable evidence prematurely.

Consumers with side effects maintain inbox/deduplication state keyed by event/consumer, perform version/authorization checks, and commit the effect plus acknowledgement consistently. Duplicate, delayed, and out-of-order events must be harmless or explicitly reconciled.

## Transport ownership

| Work type | Transport | Boundary |
|---|---|---|
| Backend domain/outbox work | PostgreSQL outbox plus Node/BullMQ as designed | Node-owned only |
| Cache/rate/realtime coordination | Redis | Ephemeral, non-authoritative |
| Autonomous Python media processing | SQS Standard plus DLQ | Versioned cross-language job contract |
| Synchronous AI decision | Authenticated backend-to-gateway HTTP | Not an event/queue substitute |
| Client realtime update | Authenticated WebSocket reference plus REST catch-up | Not authoritative history |

[ADR 0004](../adr/0004-use-redis-bullmq.md) and [ADR 0006](../adr/0006-use-sqs-for-cross-language-media-jobs.md) define the queue split.

## Initial event families

Candidate contracts, finalized contract-first in `fp-contracts`, include:

- identity/trainer: `user.registered`, `user.updated`, `trainer.applied`, `trainer.verified`;
- scheduling/booking: `slot.held`, `slot.hold_expired`, `booking.created`, `booking.confirmed`, `booking.cancelled`, `session.completed`;
- payments: `payment.order_created`, `payment.captured`, `payment.failed`, `refund.completed`, `payout.eligible`, `payout.completed`, `reconciliation.mismatch_detected`;
- communication/safety: `message.created`, `message.moderated`, `message.delivered`, `message.reported`, `moderation.alert_created`, `moderation.action_taken`, `appeal.resolved`;
- training: `workout_plan.published`, `workout.assigned`, `exercise.logged`, `progress.metric_recorded`, `review.submitted`;
- media/privacy: `media.uploaded`, `media.processing_requested`, `media.ready`, `media.rejected`, `privacy.tombstone_requested`, `privacy.domain_completed`;
- notifications: business facts create deduplicated delivery intents rather than embedding private notification content in broad events.

Names and schemas remain provisional until published by `fp-contracts`.

## Media job contract

The SQS media job is a versioned command, not a domain fact. It references media ID, expected object version/checksum, processing pipeline/version, consent/purpose reference where applicable, event/job ID, and correlation/causation. The worker returns an idempotent result through an approved backend boundary; it does not update the backend database directly.

Visibility timeouts exceed expected processing with controlled extension. Permanent invalid input moves to a terminal rejected state; transient exhaustion redrives to DLQ and alerts. Manual replay uses the same job identity or an explicit superseding identity with audit reason.

## Moderation sequencing

`message.created` refers to a persisted pending record. Duplicate workers cannot produce duplicate recipient delivery. A policy decision and message transition are atomic/idempotent. WebSocket emits only a deliverable authorized projection. AI failure follows [ADR 0007](../adr/0007-moderation-delivery-and-fallback-policy.md).

## Compatibility and evolution

- Additive optional fields are preferred.
- A consumer must declare supported versions and fail/park unknown breaking versions.
- Breaking payload semantics require a new schema version plus producer/consumer rollout and replay plan.
- Store sufficient event/outbox metadata for incident reconstruction without storing prohibited content.
- Contract CI validates examples, generated types, compatibility, and consumer compilation.

## Observability and recovery

Measure publish lag, queue depth/oldest age, processing latency, retry/failure rate, deduplication, DLQ count, and outbox/inbox backlog by safe event type/consumer. Propagate correlation/causation/trace context. Do not use user-controlled/high-cardinality or PII content as metric labels.

Run drills for duplicate, out-of-order, poison, unavailable dependency, worker termination, lost acknowledgement, DLQ replay, stale aggregate version, and privacy deletion racing pending work.

## Related documents

- [Service boundaries](service-boundaries.md)
- [Data model](data-model.md)
- [Security architecture](security.md)
- [Privacy architecture](privacy.md)
