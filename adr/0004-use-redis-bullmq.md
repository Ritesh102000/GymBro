# ADR 0004: Use Redis and BullMQ for Node-owned ephemeral work

- **Status:** Accepted
- **Decision date:** 2026-07-20
- **Owner:** Backend Platform
- **Approvers:** Platform Architecture, Operations, Security
- **Review trigger:** Queue durability/SLO requirements exceed the selected topology, Redis isolation becomes unsafe, or a job crosses the Node/runtime ownership boundary.

## Context

The NestJS backend needs caching, rate-limit coordination, Socket.IO fanout, short-lived slot holds, and background processing. The Python media worker must not depend on BullMQ's private Redis data model.

## Decision

Use Redis 7 or a later supported compatible version for bounded cache/coordination data, the Socket.IO adapter, and Node-owned BullMQ jobs. Define separate prefixes, retention/TTL, memory/eviction expectations, ownership, and operational dashboards for each use.

BullMQ is at-least-once. Producers and consumers use stable job IDs, idempotent side effects, bounded retry/backoff, failure classification, and dead-letter/manual-recovery behavior where business effects matter. Database state plus transactional outbox remains authoritative; Redis/BullMQ is not the financial, booking, consent, or audit system of record.

Autonomous Python media jobs use SQS under [ADR 0006](0006-use-sqs-for-cross-language-media-jobs.md). Synchronous AI calls use authenticated HTTP to `fp-ai-gateway` under [ADR 0002](0002-isolate-openai-gateway.md).

## Consequences

- NestJS integration and local operation are straightforward.
- Redis interruption, duplicate delivery, eviction, and queue lag must be designed and tested.
- Cache loss cannot corrupt authoritative state; workers must rebuild or retry safely.
- Queue ownership is explicit, avoiding Python consumption of BullMQ internals.

## Rejected alternatives

- **Use Redis as authoritative storage:** rejected for durability and integrity boundaries.
- **Let Python consume BullMQ internals:** rejected because it couples languages to an implementation-private protocol.
- **Use one queue technology for every interaction:** rejected because synchronous AI and durable cross-language media work have different semantics.

## Test and compliance implications

- Test duplicate, delayed, out-of-order, retry-exhausted, worker-crash, Redis-restart, and poison-job behavior.
- Monitor queue depth/age, failures, retries, DLQ/manual backlog, Redis latency/memory/evictions, and Socket.IO health.
- Never place secrets, payment credentials, raw health data, or full chat/media payloads in jobs when a protected record reference suffices.

## Related documents

- [Event model](../architecture/event-model.md)
- [Service boundaries](../architecture/service-boundaries.md)
- [ADR 0006](0006-use-sqs-for-cross-language-media-jobs.md)
