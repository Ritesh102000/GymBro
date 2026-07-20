# ADR 0006: Use SQS with a dead-letter queue for cross-language media jobs

- **Status:** Accepted
- **Decision date:** 2026-07-20
- **Owner:** Media and Cloud Platform
- **Approvers:** Platform Architecture, Backend Engineering, Security, Privacy
- **Review trigger:** Ordering/throughput/latency requirements cannot be met, a new cross-language workload has different semantics, or media job ownership moves into the Node backend.

## Context

The NestJS backend authorizes uploads and records media state, while an autonomous Python worker validates and transforms uploaded objects. Sharing BullMQ internals with Python would couple the worker to a Node-specific Redis protocol and weaken independent scaling/recovery.

## Decision

Use versioned Amazon SQS Standard queues with dead-letter queues for autonomous backend-to-media-worker jobs. Use a pinned SQS-compatible emulator locally. BullMQ remains limited to Node-owned work under [ADR 0004](0004-use-redis-bullmq.md).

The backend writes authoritative media state and an outbox record in one PostgreSQL transaction. An idempotent publisher sends a minimal job containing event/job ID, schema version, media record ID, expected object version/checksum, requested pipeline, correlation/causation IDs, and attempt metadata. Do not include raw file bytes, signed URLs, credentials, unnecessary PII, or full user content.

The media worker:

- validates schema and fetches authorized quarantine objects with workload identity;
- deduplicates by job/event and processing version;
- extends visibility only while making measurable progress;
- applies bounded retries with classified permanent/transient failures;
- records an idempotent result through the approved backend contract/event boundary;
- sends poison/exhausted jobs to a DLQ for alerted, audited replay or rejection.

Queue retention, visibility timeout, redrive count, concurrency, and autoscaling are configured per measured pipeline duration. No consumer assumes FIFO or exactly-once delivery.

## Consequences

- Node and Python runtimes integrate through a stable versioned message contract.
- AWS adds queue/IAM/DLQ/monitoring cost and local emulation requirements.
- Duplicate/out-of-order delivery and result races must be explicitly handled.
- SQS depth and oldest-message age can drive KEDA scaling for the media worker.

## Rejected alternatives

- **Python consumes BullMQ:** rejected because the protocol is Node-library-owned.
- **Synchronous API processing:** rejected because scans/transforms exceed safe request lifetimes and need independent retry/scale.
- **Raw S3 notification as the full workflow:** rejected because authorization, expected version, purpose, idempotency, and state transition must originate from the backend.

## Test and compliance implications

- Test duplicate, out-of-order, stale object version, long-running visibility extension, worker death, poison input, redrive, replay, and unauthorized queue/object access.
- Alerts cover queue depth, oldest age, retry rate, DLQ count, and quarantined-item age.
- Privacy deletion/legal-hold events must cancel, supersede, or constrain pending media processing safely.

## Related documents

- [Event model](../architecture/event-model.md)
- [Privacy architecture](../architecture/privacy.md)
- [ADR 0004](0004-use-redis-bullmq.md)
- [ADR 0008](0008-media-ai-privacy-and-consent.md)
