# ADR 0003: Use PostgreSQL as the transactional system of record

- **Status:** Accepted
- **Decision date:** 2026-07-20
- **Owner:** Backend and Data Platform
- **Approvers:** Platform Architecture, Payments Engineering, Security
- **Review trigger:** Proven scale/availability/data-shape requirements cannot be met after query, index, partition, connection, and read-scaling work.

## Context

Bookings, overlapping slots, payment ledgers, idempotency, role assignments, audit history, and versioned training plans require transactions, constraints, relational joins, and mature operational recovery. The initial product benefits from one authoritative consistency boundary.

## Decision

Use PostgreSQL 16 or a later supported compatible version through Prisma as the primary transactional database. Production uses private KMS-encrypted Amazon RDS PostgreSQL, one instance/cluster per environment, with domain-owned logical schemas.

All primary keys are UUIDs. Every core table contains timezone-aware `created_at`, `updated_at`, and nullable `deleted_at`. Mutable data uses soft deletion; immutable financial, audit, event, and reconciliation history keeps `deleted_at` null and uses compensating records. Store timestamps in UTC and user/trainer IANA time zones separately.

Money uses integer paise plus an explicit ISO currency code. Booking/payment concurrency uses database constraints, transactions, and row/advisory locks. Outbox/inbox records bridge transactional state and at-least-once delivery.

Migration credentials are separate from runtime roles. Migrations follow expand/contract compatibility and are tested from the prior production-like schema.

## Consequences

- Strong transactions and constraints protect marketplace/financial invariants.
- Domain joins and audit queries are simpler during the modular-monolith stage.
- Connection capacity, long transactions, locks, and migration compatibility require active monitoring.
- Analytics must use governed replicated/exported data rather than burdening production or bypassing privacy rules.

## Rejected alternatives

- **NoSQL as the primary store:** rejected because core invariants are relational and transactional.
- **Database per module immediately:** rejected because it forces distributed consistency without a proven need.
- **Floating-point money:** prohibited because it cannot preserve exact financial calculations.

## Test and compliance implications

- Migration, rollback/forward-recovery, constraint, index, authorization, soft-delete, and restore tests are mandatory.
- Race tests must prove at most one confirmed booking for one slot.
- Ledger tests must prove balanced append-only journals under retry/replay.
- Backup/PITR, access denial, retention/legal-hold, and deletion/anonymization drills are required before production.

## Related documents

- [Data model](../architecture/data-model.md)
- [Event model](../architecture/event-model.md)
- [ADR 0001](0001-use-modular-monolith.md)
