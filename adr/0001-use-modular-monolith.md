# ADR 0001: Use a modular monolith for the business backend

- **Status:** Accepted
- **Decision date:** 2026-07-20
- **Owner:** Platform Architecture
- **Approvers:** Backend Engineering, Cloud Platform, Security
- **Review trigger:** A measured domain requires independent scaling, availability, ownership, data isolation, or release cadence that the modular deployment cannot satisfy.

## Context

GymBro spans identity, trainers, scheduling, bookings, payments, communication, training, moderation, notifications, and administration. Splitting these domains into network services before workflows and operational behavior are proven would add distributed transactions, compatibility management, incident surface, and cost without evidence that independent services are required.

The project still needs strong domain boundaries and multiple runtime profiles for APIs, WebSockets, background jobs, and scheduled work.

## Decision

Implement the business system of record in `fp-backend` as one NestJS modular monolith with four independently runnable entry points: API, worker, WebSocket, and cron/scheduler.

Each domain module owns its models/repositories, application services, authorization policies, contracts, events, migrations, and tests. A module must not import another module's persistence repository directly. Cross-module interaction uses an application service, explicit port, or domain event. Public and asynchronous contracts remain versioned in `fp-contracts`.

Deploy runtime entry points independently so resource profiles and replica counts can differ while code and transactions remain coherent. Preserve extraction seams, but do not build speculative network boundaries.

## Consequences

### Positive

- Cross-domain invariants can use PostgreSQL transactions.
- Local development, debugging, migrations, and initial operations stay tractable.
- Domain ownership and runtime scaling remain explicit without premature distributed systems.

### Costs and risks

- Poor review discipline could erode module boundaries.
- One release artifact can increase coordination and blast radius.
- Hot domains may eventually need extraction.

Mitigate with dependency rules, ownership tests, module-level observability, backward-compatible contracts/migrations, and independently deployed runtime entry points.

## Rejected alternatives

- **Microservice per domain now:** rejected because operational and consistency costs are not justified by measured demand.
- **Unstructured single application:** rejected because it prevents safe ownership and future extraction.
- **Single runtime process:** rejected because API, WebSocket, workers, and schedules have different scaling/failure behavior.

## Test and compliance implications

- CI must reject forbidden cross-module imports.
- Integration tests cover transactions and outbox/inbox behavior across boundaries.
- Runtime images are tested independently for health, readiness, shutdown, resources, and permissions.
- Extraction requires a new ADR with data ownership, migration, compatibility, rollback, SLO, and security analysis.

## Related documents

- [Service boundaries](../architecture/service-boundaries.md)
- [Architecture overview](../architecture/overview.md)
- [Architecture constitution](../program/plan.md)
