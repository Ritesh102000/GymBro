# Fitness Platform Step-by-Step Implementation Guide

- **Product:** GymBro Fitness Trainer Marketplace
- **Repository prefix:** `fp-`
- **Architecture authority:** [`plan.md`](./plan.md)
**Mode:** Execute one numbered step at a time

## How to use this guide

This guide decomposes the platform into six dependency-ordered phases. Each numbered step is intentionally scoped so it can be requested with one prompt such as `Execute Step 2.6` and completed without implementing later work.

For every execution request:

1. Read the complete step, its dependencies, and its DoD.
2. Read the relevant constraints in `plan.md`.
3. Inspect the current repository before editing.
4. Create or modify only the listed files plus unavoidable generated lockfiles/artifacts.
5. Add the tests and documentation required by the step.
6. Run the named verification and report actual results.
7. Stop after the step and wait for confirmation.

Paths are relative to the named target repository. A path ending in `/` means the step may create the smallest coherent set of files inside that directory. Tool/package versions must be pinned to mutually compatible supported versions at execution time.

**Channel priority:** iOS and Android are the primary customer/trainer products. Phase 2 uses `fp-web` to prove the marketplace vertical slice early and to establish the admin/operations surface, while Phase 5 implements the primary mobile experience. Every backend/contract step must nevertheless support mobile retry, intermittent connectivity, multiple devices, deep-linkable resources, cursor pagination, and non-cookie authentication from the start.

## Global execution rules

- Do not generate future-step placeholders that pretend to be implemented. A compile-safe interface or explicit `NotImplemented` boundary is acceptable only when the current step requires it.
- Do not put live secrets in files. `.env.example` contains safe placeholders.
- Every endpoint must be represented in `fp-contracts` before or in the same approved step as its implementation.
- Every database change includes a migration, constraints/indexes, and tests.
- Every mutation includes authentication, authorization, validation, audit behavior, and idempotency where required by `plan.md`.
- Every runtime change preserves health, readiness, metrics, logging, tracing, and graceful shutdown.
- Provider integrations use adapters and sandbox/fake implementations in automated tests.
- Generated clients/types are never hand-edited.
- No production deploy occurs before Phase 6 launch gates.

## Phase 1: Foundation

**Phase outcome:** Establish authoritative documentation/contracts, reproducible local dependencies, a deployable backend skeleton, the base PostgreSQL model, identity/RBAC, customer/trainer profiles, and foundation CI.

**Phase exit gate:** A developer can start the local dependencies, migrate/seed the database, run the four backend entry points, register and authenticate a user, access a role-protected profile endpoint, and pass contract, lint, type, unit, integration, image, and smoke checks.

### Step 1.1: Initialize `fp-docs` and resolve foundation architecture decisions

- **Target Repo:** `fp-docs`
- **Depends On:** None
- **Files to Create/Modify:** `README.md`, `architecture/overview.md`, `architecture/service-boundaries.md`, `architecture/data-model.md`, `architecture/event-model.md`, `architecture/ai-architecture.md`, `architecture/security.md`, `architecture/privacy.md`, `product/user-flows.md`, `product/trainer-flows.md`, `product/admin-flows.md`, `adr/README.md`, `adr/0001-use-modular-monolith.md`, `adr/0002-isolate-openai-gateway.md`, `adr/0003-use-postgresql.md`, `adr/0004-use-redis-bullmq.md`, `adr/0005-select-identity-provider.md`, `adr/0006-use-sqs-for-cross-language-media-jobs.md`, `adr/0007-moderation-delivery-and-fallback-policy.md`, `adr/0008-media-ai-privacy-and-consent.md`, `program/plan.md`, `program/step-by-step-implementation-guide.md`
- **Implementation Instructions:** Initialize the documentation repository, copy the accepted root planning documents into `program/`, document ADR status/numbering, and link every architecture/product document. Resolve and accept the identity boundary, SQS/DLQ media transport, message moderation delivery/failure policy, and image/AI consent/redaction policy before dependent code; leave later provider choices explicitly owned and dated.
- **Definition of Done (DoD):** All listed documents exist and links resolve; ADRs 0005-0008 are accepted with owners/consequences/test implications; remaining decisions have owners/deadlines; accepted principles match `plan.md`; no document claims an unimplemented feature exists.
- **Verification:** Run a Markdown link/lint check and manually verify the program-document copies match the accepted root files.

### Step 1.2: Initialize `fp-contracts` validation and generation tooling

- **Target Repo:** `fp-contracts`
- **Depends On:** Step 1.1
- **Files to Create/Modify:** `README.md`, `package.json`, `pnpm-lock.yaml`, `Makefile`, `.editorconfig`, `.gitignore`, `openapi/`, `asyncapi/`, `schemas/json/`, `types/typescript/`, `codegen/openapi-ts.config.ts`, `codegen/asyncapi.config.ts`, `scripts/validate-schemas.sh`, `scripts/generate-types.sh`
- **Implementation Instructions:** Create a package that can lint OpenAPI, AsyncAPI, and JSON Schema, then deterministically generate TypeScript types/clients. Pin tool versions and expose consistent `lint`, `validate`, `generate`, `check-generated`, and `test` commands.
- **Definition of Done (DoD):** A clean checkout installs from the lockfile; empty/minimal valid contract documents pass validation; generation is deterministic; re-running generation produces no diff.
- **Verification:** Run `pnpm install --frozen-lockfile`, the validation command, the generation command twice, and `git diff --exit-code`.

### Step 1.3: Define shared backend API conventions

- **Target Repo:** `fp-contracts`
- **Depends On:** Step 1.2
- **Files to Create/Modify:** `openapi/backend-api.yaml`, `openapi/components/common.yaml`, `openapi/components/security.yaml`, `openapi/components/errors.yaml`, `openapi/components/pagination.yaml`, `schemas/json/error.json`, `schemas/json/page.json`
- **Implementation Instructions:** Define `/api/v1`, bearer authentication, client/trainer/admin roles, correlation/request IDs, cursor pagination, validation errors, standard error codes, timestamps, UUID formats, and `Idempotency-Key` semantics. Include reusable response and parameter components.
- **Definition of Done (DoD):** The backend OpenAPI document validates, contains one health example plus reusable conventions, and generated types compile without `any` for shared request/response objects.
- **Verification:** Run contract lint/validate, generate types, compile the generated package, and inspect the rendered API documentation.

### Step 1.4: Define foundation backend API operations

- **Target Repo:** `fp-contracts`
- **Depends On:** Step 1.3
- **Files to Create/Modify:** `openapi/backend-api.yaml`, `openapi/paths/auth.yaml`, `openapi/paths/users.yaml`, `openapi/paths/privacy.yaml`, `openapi/paths/trainers.yaml`, `openapi/paths/admin-verification.yaml`, `schemas/json/user.json`, `schemas/json/trainer.json`, `schemas/json/consent.json`, `schemas/json/data-export.json`, `schemas/json/account-deletion.json`
- **Implementation Instructions:** Specify register/login/refresh/logout, OTP/recovery start/verify/reset, current-user GET/PATCH, consent, export request/status/download, deletion request/status/cancel where policy permits, trainer apply/detail/update, and basic admin review. Include enumeration-safe recovery, recent-auth, role/ownership, validation, legal-hold-safe states, conflict/rate-limit responses, and PII-free examples.
- **Definition of Done (DoD):** Every Phase 1 identity/profile/privacy endpoint has schemas; auth/recent-auth and ownership are explicit; export/deletion lifecycle states support later async fulfillment; examples validate; generated clients compile.
- **Verification:** Validate and bundle OpenAPI, run generation/check-generated, and run schema example tests.

### Step 1.5: Define the AI gateway contract skeleton

- **Target Repo:** `fp-contracts`
- **Depends On:** Step 1.3
- **Files to Create/Modify:** `openapi/ai-gateway.yaml`, `openapi/components/ai-common.yaml`, `schemas/json/ai-request-metadata.json`, `schemas/json/ai-error.json`
- **Implementation Instructions:** Define `/v1/ai`, internal-service authentication, request/correlation IDs, consent context, redaction metadata, structured error/refusal/incomplete states, and health/readiness/metrics documentation. List all required AI endpoints but only fully specify shared envelopes in this step.
- **Definition of Done (DoD):** The AI OpenAPI contract validates, contains all eight required endpoint paths, exposes no public/user auth scheme, and generates stable Python/TypeScript-consumable schemas.
- **Verification:** Validate/bundle the spec and run generated-type compilation.

### Step 1.6: Define the event envelope and foundation events

- **Target Repo:** `fp-contracts`
- **Depends On:** Steps 1.2 and 1.4
- **Files to Create/Modify:** `asyncapi/events.yaml`, `schemas/json/event-envelope.json`, `schemas/json/events/user-registered.json`, `schemas/json/events/user-updated.json`, `schemas/json/events/trainer-applied.json`, `schemas/json/events/trainer-verified.json`, `schemas/json/events/privacy-tombstone.json`
- **Implementation Instructions:** Define the versioned event envelope with event/aggregate/correlation/causation IDs, aggregate version, producer, occurred time, schema version, and minimal payload. Define initial identity/trainer facts plus a PII-free privacy tombstone for downstream deletion/anonymization and retry/DLQ metadata.
- **Definition of Done (DoD):** AsyncAPI and JSON Schemas validate, example events validate, duplicate event IDs can be identified, and generated event types compile.
- **Verification:** Run AsyncAPI lint, JSON Schema tests against valid/invalid fixtures, and type generation.

### Step 1.7: Publish the generated contract package locally

- **Target Repo:** `fp-contracts`
- **Depends On:** Steps 1.3 through 1.6
- **Files to Create/Modify:** `package.json`, `types/typescript/index.ts`, `types/typescript/package.json`, `scripts/build-package.sh`, `CHANGELOG.md`, `README.md`
- **Implementation Instructions:** Package generated API/event/entity types with explicit exports and semantic versioning. Document local linking/tarball consumption and the compatibility policy; do not publish externally yet.
- **Definition of Done (DoD):** `pnpm pack` produces a minimal installable artifact, a temporary consumer can import all public types, and generated files are reproducible.
- **Verification:** Build, pack, install the tarball into a disposable test consumer, typecheck it, and verify the package contents.

### Step 1.8: Add contract validation CI

- **Target Repo:** `fp-contracts`
- **Depends On:** Step 1.7
- **Files to Create/Modify:** `.github/workflows/validate.yaml`, `CODEOWNERS`, `CONTRIBUTING.md`, `SECURITY.md`
- **Implementation Instructions:** Run frozen install, lint, schema validation, example tests, code generation, generated-diff detection, package build, and secret scan on pull requests. Configure paths and caching without hiding failures.
- **Definition of Done (DoD):** The workflow fails for an invalid schema or stale generated file, succeeds on the baseline, and requires review from contract owners.
- **Verification:** Validate workflow syntax locally where possible and demonstrate one intentional failing contract change before reverting it.

### Step 1.9: Initialize `fp-infra` local dependency stack

- **Target Repo:** `fp-infra`
- **Depends On:** Step 1.1
- **Files to Create/Modify:** `README.md`, `Makefile`, `.gitignore`, `docker/local/docker-compose.yml`, `docker/local/.env.example`, `docker/local/init/postgres/`, `docker/local/init/minio/`, `docker/local/init/sqs/`
- **Implementation Instructions:** Define pinned PostgreSQL 16, Redis 7, MinIO, a mail-capture service, and an SQS-compatible local emulator with media queue/DLQ. Add named volumes, isolated networks, health checks, safe local credentials, and idempotent database/bucket/queue initialization. Do not add application services yet.
- **Definition of Done (DoD):** `docker compose up -d` reaches healthy state; data persists across restart; required databases/buckets/media queue/DLQ exist with expected retry/redrive settings; normal `down` preserves volumes.
- **Verification:** Validate Compose, start services, inspect health, connect to PostgreSQL/Redis/MinIO/SQS emulator, send/receive/redrive a test message, restart, and stop cleanly.

### Step 1.10: Add local environment operations and reset documentation

- **Target Repo:** `fp-infra`
- **Depends On:** Step 1.9
- **Files to Create/Modify:** `Makefile`, `scripts/local-up.sh`, `scripts/local-down.sh`, `scripts/local-status.sh`, `scripts/local-reset.sh`, `docs/runbooks/local-development.md`
- **Implementation Instructions:** Add idempotent commands for start/status/stop and an explicitly destructive reset that requires confirmation. Document ports, credentials, volume behavior, health troubleshooting, and how sibling repositories join the shared network.
- **Definition of Done (DoD):** Normal stop preserves data; destructive reset is clearly gated; status reports unhealthy dependencies; shell lint passes.
- **Verification:** Exercise start/status/stop twice, test reset only against disposable local data, and run shell lint.

### Step 1.11: Initialize the NestJS multi-application backend

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.7 and 1.9
- **Files to Create/Modify:** `README.md`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `nest-cli.json`, `tsconfig.json`, `tsconfig.build.json`, `.editorconfig`, `.gitignore`, `.env.example`, `apps/api/src/main.ts`, `apps/worker/src/main.ts`, `apps/websocket/src/main.ts`, `apps/cron/src/main.ts`, `libs/`, `modules/`, `test/`
- **Implementation Instructions:** Create four NestJS entry points and path aliases with strict TypeScript, pinned dependencies, consistent scripts, and the locally packed `fp-contracts` dependency. Entry points may expose only bootstrap/health behavior at this step.
- **Definition of Done (DoD):** Frozen install, lint, typecheck, unit test, and builds for all four applications pass; every entry point starts with validated test configuration.
- **Verification:** Run install, lint, typecheck, tests, all builds, and start/stop each application.

### Step 1.12: Implement shared configuration, logging, health, readiness, and metrics

- **Target Repo:** `fp-backend`
- **Depends On:** Step 1.11
- **Files to Create/Modify:** `libs/common/src/config/`, `libs/common/src/logger/`, `libs/common/src/health/`, `libs/common/src/metrics/`, `libs/common/src/errors/`, `apps/*/src/main.ts`, `test/integration/health/`
- **Implementation Instructions:** Add startup configuration validation, JSON logs with correlation IDs and redaction, W3C/OpenTelemetry trace propagation hooks, `/healthz`, dependency-aware `/readyz`, Prometheus `/metrics`, graceful shutdown, and safe error mapping. Workers/scheduler expose internal health servers.
- **Definition of Done (DoD):** Invalid configuration fails fast without leaking values; liveness stays process-only; readiness reflects PostgreSQL/Redis requirements; traces correlate with safe logs/metrics; shutdown completes in-flight work within a bound.
- **Verification:** Run unit/integration tests, curl all three endpoints for each runtime, simulate an unavailable dependency, inspect logs, and send termination signals.

### Step 1.13: Add Prisma and domain-schema database foundation

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.9, 1.11, and 1.12
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `libs/database/src/prisma.module.ts`, `libs/database/src/prisma.service.ts`, `libs/database/src/transaction.ts`, `test/integration/database/`
- **Implementation Instructions:** Configure PostgreSQL, UUIDs, timezone-aware timestamps, schema namespaces, naming conventions, transaction helper, migration workflow, and test isolation. Create only the minimum platform/audit primitives needed by later foundation steps.
- **Definition of Done (DoD):** A clean database migrates from zero, Prisma client generates, the service connects/disconnects safely, transaction rollback is proven, and migration drift checks pass.
- **Verification:** Reset a disposable database, apply migrations, generate client, run integration tests, and run migration-status/drift checks.

### Step 1.14: Implement audit, idempotency, outbox, and inbox primitives

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.6 and 1.13
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `libs/common/src/audit/`, `libs/common/src/idempotency/`, `libs/events/src/outbox/`, `libs/events/src/inbox/`, `libs/events/src/event-envelope.ts`, `test/integration/cross-cutting/`
- **Implementation Instructions:** Add append-only audit records, request idempotency records with scope/request hash/result reference, transactional outbox records, inbox deduplication, and safe retention/status fields. Make unique constraints enforce duplicate protection.
- **Definition of Done (DoD):** Repeating the same key/request returns the stored outcome; reusing a key with a different payload conflicts; a transaction commits business row plus outbox atomically; duplicate inbox events execute a side effect once.
- **Verification:** Run database integration and concurrency tests, then inspect constraints and migration SQL.

### Step 1.15: Dockerize all backend entry points

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.11 through 1.14
- **Files to Create/Modify:** `Dockerfile.api`, `Dockerfile.worker`, `Dockerfile.websocket`, `Dockerfile.cron`, `.dockerignore`, `docker-compose.yml`, `scripts/docker-smoke.sh`
- **Implementation Instructions:** Use dependency/build/runtime stages that correctly copy workspace manifests and installed dependencies, prune runtime content, run as non-root, include health behavior, and handle termination. Add local Compose service definitions that join the `fp-infra` dependency network without embedding credentials.
- **Definition of Done (DoD):** All four images build from a clean context, contain no dev secrets, run as non-root, reach ready state against local dependencies, pass image scan/smoke checks, and shut down cleanly.
- **Verification:** Build without cache, inspect image user/history, start Compose profiles, run smoke script, scan images, terminate each container, and check exit behavior.

### Step 1.16: Model identity, sessions, roles, and permissions

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.1, 1.4, and 1.13
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/identity/src/entities/`, `modules/identity/src/repositories/`, `modules/identity/test/`, `prisma/seed/roles.ts`
- **Implementation Instructions:** Add users/identity subjects, roles, permissions, user-role assignments, refresh-token families or provider-session references, verification status, and account lifecycle fields. Keep credentials out of the database when a managed provider owns them.
- **Definition of Done (DoD):** Migrations apply, default roles/permissions seed idempotently, uniqueness and lifecycle constraints hold, and repository tests prevent cross-role or duplicate-subject corruption.
- **Verification:** Run migrations/seeds twice and execute unit/integration tests with uniqueness and revocation cases.

### Step 1.17: Implement registration, login, OTP, and account recovery

- **Target Repo:** `fp-backend`
- **Depends On:** Step 1.16
- **Files to Create/Modify:** `modules/identity/src/controllers/auth.controller.ts`, `modules/identity/src/services/registration.service.ts`, `modules/identity/src/services/login.service.ts`, `modules/identity/src/services/recovery.service.ts`, `modules/identity/src/services/otp.service.ts`, `modules/identity/src/dto/`, `modules/identity/src/guards/`, `modules/identity/test/`, `apps/api/src/app.module.ts`
- **Implementation Instructions:** Implement contract-aligned registration/login and selected-provider OTP/recovery start/verify/reset, normalize identifiers, hash/store only necessary challenge metadata, rate/resend/attempt/expiry limits, map provider identities, audit outcomes, and use enumeration-safe responses.
- **Definition of Done (DoD):** Registration/login returns contract-compliant session data; valid recovery resets/revokes according to policy; invalid/expired/replayed/rate-limited challenges fail safely; duplicate/unknown-account responses do not enumerate; credentials/codes/tokens never log.
- **Verification:** Run unit/integration/contract tests for valid, duplicate, invalid, expired, replayed, resend/rate-limit, locked, unknown-account, concurrent, and provider-failure cases.

### Step 1.18: Implement token refresh, rotation, logout, and revocation

- **Target Repo:** `fp-backend`
- **Depends On:** Step 1.17
- **Files to Create/Modify:** `modules/identity/src/services/token.service.ts`, `modules/identity/src/services/session.service.ts`, `modules/identity/src/controllers/auth.controller.ts`, `modules/identity/src/guards/`, `modules/identity/test/session*.spec.ts`
- **Implementation Instructions:** Add short access-token validation, refresh rotation, replay/family revocation, logout, account-disable behavior, secure-cookie settings where applicable, and auditable revocation.
- **Definition of Done (DoD):** A refresh token works once, replay revokes the intended family, logout invalidates future refresh, disabled users lose access, and token/key material is never logged.
- **Verification:** Run unit/integration tests including concurrent refresh and replay; inspect cookie/header security behavior.

### Step 1.19: Implement RBAC and resource authorization foundation

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.16 through 1.18
- **Files to Create/Modify:** `libs/common/src/guards/`, `libs/common/src/decorators/`, `libs/common/src/auth/authorization.service.ts`, `modules/identity/src/policies/`, `test/integration/authorization/`
- **Implementation Instructions:** Implement role/permission decorators, server-side policy evaluation, default deny, admin MFA claim enforcement hook, and reusable ownership checks. Keep authentication distinct from authorization.
- **Definition of Done (DoD):** Client, trainer, admin, anonymous, disabled, and wrong-owner cases are covered by a permission matrix; protected test routes default deny; UI-independent API enforcement is proven.
- **Verification:** Run authorization matrix tests and manually attempt representative cross-account access.

### Step 1.20: Implement customer profiles, preferences, consent, and account lifecycle

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.4, 1.16, and 1.19
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/users/src/`, `modules/users/test/`, `prisma/seed/users.ts`
- **Implementation Instructions:** Implement current-user GET/PATCH, customer profile/preferences, versioned consent records, minimal health-questionnaire boundary, soft delete request state, export request state, validation, ownership, and audit. Do not collect unapproved sensitive fields.
- **Definition of Done (DoD):** Users can read/update only their profile, consent history is append-only, sensitive fields are protected/redacted, deletion/export requests are auditable, and contracts/tests pass.
- **Verification:** Run migrations, unit/integration/authorization/contract tests, and inspect audit/log redaction.

### Step 1.21: Implement trainer application and basic admin verification

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.4, 1.19, and 1.20
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/trainers/src/`, `modules/verification/src/`, `modules/admin/src/trainer-verification/`, `modules/trainers/test/`, `modules/verification/test/`, `prisma/seed/trainers.ts`
- **Implementation Instructions:** Add trainer profiles/applications, specializations/languages, verification state machine, evidence metadata (not raw files yet), admin approve/reject with reasons, badges/status, and appeals placeholder state. Audit every sensitive decision.
- **Definition of Done (DoD):** A client can submit one valid trainer application; only authorized admins can decide it; invalid transitions/conflicts fail; approved trainers gain the intended role atomically; audit history is immutable.
- **Verification:** Run migrations/seeds, state-machine/unit/integration/authorization/contract tests, and retry approve/reject requests.

### Step 1.22: Add foundation CI and end-to-end smoke test

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.11 through 1.21
- **Files to Create/Modify:** `.github/workflows/ci.yaml`, `.github/workflows/docker.yaml`, `test/e2e/foundation.e2e-spec.ts`, `test/fixtures/`, `CODEOWNERS`, `CONTRIBUTING.md`, `SECURITY.md`
- **Implementation Instructions:** Add frozen install, lint, typecheck, unit, Testcontainers integration, migration-from-zero, e2e, build, coverage, secret/dependency scan, image build/scan, and smoke checks. The e2e flow covers register, login, refresh, own-profile update, trainer apply, admin approve, and authorization denial.
- **Definition of Done (DoD):** CI passes on a clean runner, fails on stale migrations/generated contracts/test failures/secrets, and produces test/coverage/image-scan evidence without publishing images.
- **Verification:** Run the complete CI command set locally or in a pull request and record the foundation e2e result.

## Phase 2: Marketplace Core

**Phase outcome:** Deliver trainer discovery, availability, atomic slot holds, booking lifecycle, provider-backed payments, balanced ledger, refunds/payout foundations, session lifecycle, notifications, and a responsive reference/admin web marketplace while keeping contracts mobile-ready.

**Phase exit gate:** The web vertical slice `login -> discover trainer -> select slot -> create hold -> sandbox payment -> verified webhook -> confirmed booking -> notification` passes under concurrent clients, request retries, and webhook replay with exactly one booking and balanced ledger effects.

### Step 2.1: Extend contracts for catalog, scheduling, booking, and commerce

- **Target Repo:** `fp-contracts`
- **Depends On:** Phase 1 exit gate
- **Files to Create/Modify:** `openapi/paths/catalog.yaml`, `openapi/paths/availability.yaml`, `openapi/paths/bookings.yaml`, `openapi/paths/payments.yaml`, `openapi/paths/sessions.yaml`, `schemas/json/slot.json`, `schemas/json/booking.json`, `schemas/json/payment.json`, `schemas/json/ledger-entry.json`, `schemas/json/session.json`, `asyncapi/events.yaml`, `schemas/json/events/booking-*.json`, `schemas/json/events/payment-*.json`
- **Implementation Instructions:** Define discovery filters/pagination, availability/slot views, hold and booking mutations, payment order/webhook/result schemas, session operations, idempotency requirements, state enums, and commerce events. Keep provider webhook schemas isolated from public API schemas.
- **Definition of Done (DoD):** All Phase 2 operations/events validate, state enums are consistent, every booking/payment mutation documents idempotency and conflicts, examples generate typed clients, and compatibility CI passes.
- **Verification:** Run all contract validation, generation, example, and package-consumer checks.

### Step 2.2: Model trainer catalog data and search indexes

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.1
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/catalog/src/`, `modules/catalog/test/`, `prisma/seed/specializations.ts`
- **Implementation Instructions:** Add searchable trainer projection fields, specializations/languages/levels/ratings, visibility rules, saved trainers if in MVP, and PostgreSQL search/filter indexes. Only verified/active trainers appear publicly.
- **Definition of Done (DoD):** Search/filter/sort/pagination match the contract, unauthorized/private fields never appear, query plans use intended indexes on representative data, and deterministic ranking tests pass.
- **Verification:** Run migration, repository/API/authorization tests, seed representative data, and inspect `EXPLAIN ANALYZE` for primary searches.

### Step 2.3: Implement trainer discovery and detail APIs

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.2
- **Files to Create/Modify:** `modules/catalog/src/controllers/`, `modules/catalog/src/services/`, `modules/catalog/src/dto/`, `modules/catalog/src/mappers/`, `modules/catalog/test/`
- **Implementation Instructions:** Implement trainer list/detail, filters, cursor pagination, ranking, and safe public projection. Apply rate limiting and stable ordering; do not expose verification evidence, PII, internal commission, or deleted profiles.
- **Definition of Done (DoD):** Contract tests pass for public/authenticated users, pagination has no duplicates/gaps under stable data, hidden trainers stay hidden, and query latency is measured on seeded data.
- **Verification:** Run unit/integration/contract tests and exercise filter/sort/pagination edge cases.

### Step 2.4: Model availability templates, exceptions, slots, and holds

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.1
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/scheduling/src/entities/`, `modules/scheduling/src/repositories/`, `modules/scheduling/test/`, `prisma/seed/slots.ts`
- **Implementation Instructions:** Add IANA time zone, recurring availability templates, date exceptions, buffer rules, generated UTC slots, hold ownership/expiry, and uniqueness/exclusion constraints needed to prevent overlapping active capacity.
- **Definition of Done (DoD):** Migrations enforce core overlap/uniqueness rules, UTC/time-zone conversion is deterministic, and tests cover midnight, leap date, DST zones, buffer time, exceptions, and soft-deleted templates.
- **Verification:** Run migrations and database integration/concurrency/time-zone tests.

### Step 2.5: Implement trainer availability management

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.4
- **Files to Create/Modify:** `modules/scheduling/src/controllers/availability.controller.ts`, `modules/scheduling/src/services/availability.service.ts`, `modules/scheduling/src/dto/`, `modules/scheduling/src/policies/`, `modules/scheduling/test/availability*.spec.ts`
- **Implementation Instructions:** Implement create/update templates and exceptions with trainer ownership, optimistic concurrency/version checks, validation, audit, and an event notifying slot regeneration.
- **Definition of Done (DoD):** Trainers can mutate only their availability; stale writes conflict; invalid/overlapping templates fail clearly; changes create an audit/outbox record in the same transaction.
- **Verification:** Run unit/integration/authorization/contract tests and retry identical mutations.

### Step 2.6: Implement deterministic slot generation

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.5
- **Files to Create/Modify:** `modules/scheduling/src/services/slot-generator.service.ts`, `modules/scheduling/src/jobs/slot-generation.processor.ts`, `modules/scheduling/src/events/`, `modules/scheduling/test/slot-generator*.spec.ts`, `apps/worker/src/worker.module.ts`
- **Implementation Instructions:** Generate a bounded future slot window from templates/exceptions in UTC, preserve booked/held slots, retire obsolete open slots, make reruns idempotent, and publish availability-updated events.
- **Definition of Done (DoD):** Reprocessing the same version creates no duplicates; schedule changes do not corrupt active bookings/holds; boundaries and time zones pass fixture tests; job retries are safe.
- **Verification:** Run unit/integration/job-retry tests and compare two consecutive generation results.

### Step 2.7: Implement atomic slot hold and expiration

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.4 and 2.6
- **Files to Create/Modify:** `modules/scheduling/src/services/slot-hold.service.ts`, `modules/scheduling/src/controllers/slot-hold.controller.ts`, `modules/scheduling/src/jobs/expire-holds.processor.ts`, `modules/scheduling/test/slot-hold*.spec.ts`, `apps/worker/src/worker.module.ts`
- **Implementation Instructions:** Implement a 10-minute configurable hold using a transaction, locking, database constraints, actor-scoped idempotency, and an idempotent expiry job. Record correlation/audit/outbox data.
- **Definition of Done (DoD):** At most one of many concurrent clients holds a slot; same idempotency key returns the original hold; changed payload conflicts; expiry releases only eligible holds; no double release/booking occurs.
- **Verification:** Run high-concurrency database tests, fake-clock expiry tests, retry tests, and inspect constraints/locks.

### Step 2.8: Model the booking state machine

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.7
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/booking/src/entities/`, `modules/booking/src/state-machine/`, `modules/booking/src/repositories/`, `modules/booking/test/state-machine*.spec.ts`
- **Implementation Instructions:** Add bookings, state-transition history, policy snapshots, participants, slot/hold link, price/currency in integer paise, and version fields. Define allowed transitions and terminal states centrally.
- **Definition of Done (DoD):** Invalid transitions are impossible through the application service, transition history is immutable, historical price/policy is preserved, constraints prevent multiple confirmed bookings for capacity, and state tests are exhaustive.
- **Verification:** Run migrations and table-driven unit/database tests for every allowed/forbidden transition.

### Step 2.9: Implement booking creation and query APIs

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.8
- **Files to Create/Modify:** `modules/booking/src/controllers/`, `modules/booking/src/services/create-booking.service.ts`, `modules/booking/src/services/query-booking.service.ts`, `modules/booking/src/dto/`, `modules/booking/src/policies/`, `modules/booking/test/`
- **Implementation Instructions:** Create `pending_payment` bookings from valid actor-owned holds, expose authorized list/detail, calculate price from effective policy, and atomically write audit/outbox/idempotency records.
- **Definition of Done (DoD):** One hold produces at most one booking, money uses integer paise, clients/trainers/admins see only authorized projections, repeated requests return the same booking, and contracts pass.
- **Verification:** Run unit/integration/authorization/contract/concurrency tests.

### Step 2.10: Implement cancellation, reschedule, and no-show workflows

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.9
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/booking/src/services/cancellation.service.ts`, `modules/booking/src/services/reschedule.service.ts`, `modules/booking/src/services/no-show.service.ts`, `modules/booking/src/controllers/`, `modules/booking/test/`
- **Implementation Instructions:** Add policy-versioned cancellation eligibility, reschedule request/accept/reject/expiry, replacement hold/slot rules, no-show recording, audit history, and events. Financial side effects remain adapter calls for later steps.
- **Definition of Done (DoD):** All actor/time/state permissions are enforced; racing reschedule/cancel actions resolve once; original and replacement slots remain consistent; repeated commands are idempotent.
- **Verification:** Run state, authorization, fake-clock, concurrency, integration, and contract tests.

### Step 2.11: Implement packages and package credits

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.8 and 2.9
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/marketplace/src/recurring-package.policy.ts`, `modules/marketplace/src/package.service.ts`, `modules/marketplace/src/package.controller.ts`, `modules/marketplace/src/dto/marketplace.dto.ts`, `modules/marketplace/src/recurring-package.policy.spec.ts`, `test/integration/package*.spec.ts`, `test/e2e/marketplace*.spec.ts`
- **Implementation Instructions:** Model immutable three-week purchase terms and booking linkage. Accept a trainer-local `start_date` on Monday–Saturday and construct exactly three consecutive seven-day windows anchored to that date, without resetting to Monday. Treat every Sunday as rest. Allow exactly one one-hour selection on 3–6 distinct Monday–Saturday weekdays and repeat the same local weekday/time once in every window. Return all published options with the status of their three concrete dates so booked/held dates remain visible but disabled. Atomically protect all 9–18 occurrences against trainer and client overlap, derive the full upfront amount from server-owned integer-paise pricing, and make quote/create/payment retries idempotent.
- **Definition of Done (DoD):** Monday–Saturday starts work and Sunday starts fail clearly; every selected weekday occurs exactly once in each anchored window; quotes contain 9–18 sessions and the exact integer-paise total; blocked occurrences are visible and unselectable; concurrent package/one-off/hold/reschedule mutations cannot overlap either participant; package creation replays safely; payment confirmation activates bookings and the trainer-client relationship only once.
- **Verification:** Run migration, policy/unit/contract tests, concurrent database integration tests, end-to-end quote/create/capture tests, and live probes for a midweek start, Saturday start, Sunday rejection, and a partially booked recurring option.

### Step 2.12: Record payment, payout, commission, and tax decisions

- **Target Repo:** `fp-docs`
- **Depends On:** Steps 2.8 through 2.11 and provider/legal discovery
- **Files to Create/Modify:** `adr/0009-select-payment-provider.md`, `adr/0010-commission-and-rounding-policy.md`, `architecture/payments-and-ledger.md`, `product/refund-flow.md`, `product/payout-flow.md`
- **Implementation Instructions:** Decide Razorpay/Cashfree adapter baseline, provider order/webhook/payout capabilities, marketplace/KYC constraints, fee/tax/refund ownership, five-percent contract-trainer semantics, rounding, settlement delay, dispute reserves, and reconciliation evidence.
- **Definition of Done (DoD):** Decisions are accepted by product/finance/legal owners, examples balance in paise, ambiguous five-percent wording is resolved, and testable policy tables/versioning rules are documented.
- **Verification:** Review example calculations for Mid/High/Pro, contract variants, tax, partial/full refund, dispute, and payout.

### Step 2.13: Model payment events and implement the provider adapter/order flow

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.9 and 2.12
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `libs/payment/src/payment-provider.interface.ts`, `libs/payment/src/providers/`, `modules/payments/src/services/create-order.service.ts`, `modules/payments/src/controllers/orders.controller.ts`, `modules/payments/test/`, `.env.example`
- **Implementation Instructions:** Add internal payment/order/provider-event records and a sandbox adapter. Create orders only for eligible bookings, bind amounts/currency server-side, and use operation/provider idempotency without trusting client totals.
- **Definition of Done (DoD):** Same request creates one internal/provider order; mismatched amount/currency fails; provider errors map safely; credentials are validated/redacted; fake and sandbox adapter contract tests pass.
- **Verification:** Run migrations, unit/integration/contract tests, and sandbox order creation/retry tests.

### Step 2.14: Implement signed, idempotent payment webhooks

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.13
- **Files to Create/Modify:** `modules/payments/src/controllers/webhooks.controller.ts`, `modules/payments/src/services/webhook.service.ts`, `modules/payments/src/services/provider-event.service.ts`, `modules/payments/test/webhook*.spec.ts`, `test/fixtures/payment-webhooks/`
- **Implementation Instructions:** Preserve raw body for signature verification, apply timestamp/replay policy, deduplicate provider event IDs, process out-of-order statuses, and store immutable provider evidence with sensitive-field redaction.
- **Definition of Done (DoD):** Valid events apply once; duplicates return success without effects; invalid signatures/timestamps fail; out-of-order events cannot regress final state; processing is observable and retry-safe.
- **Verification:** Replay signed fixtures concurrently, send tampered/stale/unknown fixtures, and run provider sandbox webhook tests.

### Step 2.15: Implement the balanced ledger and commission engine

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.12 through 2.14
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/payments/src/ledger/`, `modules/payments/src/commission/`, `modules/payments/test/ledger*.spec.ts`, `modules/payments/test/commission*.spec.ts`
- **Implementation Instructions:** Add append-only journal/entries/accounts for user, trainer, platform, tax, refund, and payout. Implement pure effective-dated price/commission/tax calculation plus an idempotent `postJournal` service that accepts an authorized posting command. Do not consume provider captures or transition bookings in this step.
- **Definition of Done (DoD):** Calculation/posting tests prove every journal balances to zero; no duplicate journal exists for an idempotency key; historical policy and rounding are deterministic; ledger rows cannot be updated/deleted; no provider webhook/capture orchestration exists here.
- **Verification:** Run property-based/table-driven calculations, database immutability tests, webhook replay tests, and a balance-check query.

### Step 2.16: Confirm bookings from captured payments

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.7, 2.9, 2.14, and 2.15
- **Files to Create/Modify:** `modules/payments/src/services/capture-orchestrator.service.ts`, `modules/booking/src/services/confirm-booking.service.ts`, `modules/scheduling/src/services/confirm-slot.service.ts`, `modules/payments/test/capture-orchestrator*.spec.ts`
- **Implementation Instructions:** As the sole owner of captured-payment orchestration, accept authoritative capture, invoke the Step 2.15 ledger posting service exactly once, transition booking, convert the matching hold/slot, create audit/outbox records, and handle capture-versus-expiry races according to policy.
- **Definition of Done (DoD):** Capture results in exactly one confirmed booking and balanced journal; replays are no-ops; race tests never double-book; unrecoverable inconsistency raises an alert/reconciliation item.
- **Verification:** Run concurrent capture/expiry/replay integration tests and inspect booking/slot/ledger/outbox state.

### Step 2.17: Implement refunds and cancellation financial effects

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.10, 2.15, and 2.16
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/payments/src/refunds/`, `modules/booking/src/services/cancellation.service.ts`, `modules/payments/test/refunds*.spec.ts`
- **Implementation Instructions:** Calculate policy-based refundable paise, create provider refund requests idempotently, process refund webhooks, post compensating ledger entries, and synchronize booking refund state without rewriting captured history.
- **Definition of Done (DoD):** Full/partial/no-refund cases are deterministic; total refunds cannot exceed capture; retries/webhook replay do not duplicate money; cancellation state and ledger remain reconcilable.
- **Verification:** Run calculation, provider-failure, retry, out-of-order webhook, and reconciliation tests.

### Step 2.18: Implement training-session lifecycle without video

- **Target Repo:** `fp-backend`
- **Depends On:** Step 2.16
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/booking/src/sessions/`, `modules/booking/test/sessions*.spec.ts`
- **Implementation Instructions:** Create session records for confirmed bookings and implement authorized get/start/complete with join/start windows, actor checks, transition history, completion evidence metadata, and events. Video tokens arrive in Phase 3.
- **Definition of Done (DoD):** Only booking participants/admin can read; only allowed actors/times can start/complete; completion is idempotent and drives payout-eligibility timing without directly paying.
- **Verification:** Run state, fake-clock, authorization, idempotency, and contract tests.

### Step 2.19: Implement payout eligibility, requests, and reconciliation

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.12, 2.15, 2.17, and 2.18
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/payments/src/payouts/`, `modules/payments/src/reconciliation/`, `apps/cron/src/`, `modules/payments/test/payout*.spec.ts`, `modules/payments/test/reconciliation*.spec.ts`
- **Implementation Instructions:** Derive trainer available balance only from completed, settled, undisputed session-linked ledger entries; apply reserves/dispute windows; create payout requests/provider references; process completion/failure; and import provider settlement data into reconciliation runs.
- **Definition of Done (DoD):** Incomplete sessions cannot fund payout; trainers cannot overdraw; one balance unit is paid once; failed payouts remain recoverable; reconciliation flags missing/duplicate/amount mismatches; all changes are auditable.
- **Verification:** Run session-eligibility, concurrency, retry, provider fixture, and matched/mismatched reconciliation tests.

### Step 2.20: Implement basic notification queue and delivery adapters

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.14 and 2.16
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/notifications/src/`, `libs/notification/src/`, `apps/worker/src/`, `modules/notifications/test/`, `.env.example`
- **Implementation Instructions:** Add notification/preferences/templates/delivery-attempt records, BullMQ job processing, in-app and local email adapters, retries/backoff/DLQ, and booking/payment/session event handlers. Enforce preference and mandatory-transactional categories.
- **Definition of Done (DoD):** Confirmed booking produces one in-app/email notification per intended recipient; duplicate events do not duplicate delivery intent; provider failure retries then DLQs with alert metrics; content contains no excess PII.
- **Verification:** Run event/queue/integration tests, simulate provider failure, and inspect metrics/DLQ/redacted logs.

### Step 2.21: Initialize the Next.js web application and generated API client

- **Target Repo:** `fp-web`
- **Depends On:** Steps 1.7 and 2.1
- **Files to Create/Modify:** `README.md`, `package.json`, lockfile, `tsconfig.json`, `next.config.*`, `tailwind.config.*`, `.env.example`, `Dockerfile`, `.dockerignore`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/lib/api-client.ts`, `src/lib/query-client.ts`, `src/components/ui/`, `tests/`, `.github/workflows/ci.yaml`, `.github/workflows/docker.yaml`
- **Implementation Instructions:** Scaffold one accessible Next.js app with customer/trainer/admin route groups, strict TypeScript, Tailwind, TanStack Query, generated contract client, environment validation, error boundary, loading/empty states, privacy-safe trace/correlation hooks, a non-root production image, and baseline CI/image checks. Do not add business pages yet.
- **Definition of Done (DoD):** Lint/typecheck/unit/build and CI pass; the image runs/scans without secrets; API base URL is validated; root page and global error/loading states render accessibly and responsively.
- **Verification:** Run frozen install, lint, typecheck, tests, production build, Docker smoke test, and accessibility smoke check.

### Step 2.22: Implement web authentication, session handling, and role navigation

- **Target Repo:** `fp-web`
- **Depends On:** Steps 1.17 through 1.19 and 2.21
- **Files to Create/Modify:** `src/app/auth/`, `src/features/auth/`, `src/lib/auth.ts`, `src/middleware.ts`, `src/components/navigation/`, `tests/unit/auth/`, `tests/e2e/auth.spec.ts`
- **Implementation Instructions:** Implement login/register/logout/session refresh through the backend/selected provider, secure cookie/token behavior, server-side route protection, and role-aware navigation. Do not rely on client-only guards.
- **Definition of Done (DoD):** Client/trainer/admin land in allowed areas; anonymous/wrong-role users are denied safely; refresh/logout work; no token or secret enters local storage/logs/client source maps unless explicitly approved.
- **Verification:** Run unit/Playwright tests for valid, expired, logged-out, and wrong-role sessions; inspect built assets for secrets.

### Step 2.23: Implement trainer discovery and profile pages

- **Target Repo:** `fp-web`
- **Depends On:** Steps 2.3 and 2.22
- **Files to Create/Modify:** `src/app/(customer)/trainers/page.tsx`, `src/app/(customer)/trainer/[id]/page.tsx`, `src/features/trainers/`, `src/components/filters/`, `tests/unit/trainers/`, `tests/e2e/trainer-discovery.spec.ts`
- **Implementation Instructions:** Build responsive search/filter/sort/pagination, trainer cards, detail/profile, availability preview, saved-state hook if supported, URL-synchronized filters, and full loading/empty/error/retry states.
- **Definition of Done (DoD):** Pages consume only generated client/types, are keyboard/screen-reader usable, preserve filters in URL, never display private fields, and pass responsive/e2e tests.
- **Verification:** Run unit/Playwright/accessibility tests across mobile/desktop viewports and API error/empty states.

### Step 2.24: Implement web slot selection, booking checkout, and payment handoff

- **Target Repo:** `fp-web`
- **Depends On:** Steps 2.7, 2.9, 2.13, and 2.23
- **Files to Create/Modify:** `src/features/bookings/`, `src/features/payments/`, `src/app/(customer)/bookings/new/`, `src/components/booking/`, `tests/unit/checkout/`, `tests/e2e/checkout.spec.ts`
- **Implementation Instructions:** Implement time-zone-aware slot selection, hold countdown, booking/order creation with stable idempotency key, server-authoritative price display, provider SDK/redirect handoff, pending status, and recovery after refresh/timeout. Never mark payment successful from client redirect alone.
- **Definition of Done (DoD):** One user action creates one hold/booking/order; expiration is handled; price/currency match server response; reload resumes safely; success appears only after backend-confirmed status; accessibility/e2e tests pass.
- **Verification:** Run unit/e2e tests using sandbox/fake provider, refresh/retry/expiry cases, and inspect network/client bundle for secrets.

### Step 2.25: Implement customer/trainer marketplace dashboards

- **Target Repo:** `fp-web`
- **Depends On:** Steps 2.10, 2.18 through 2.20, and 2.22
- **Files to Create/Modify:** `src/app/(customer)/dashboard/`, `src/app/(customer)/bookings/`, `src/app/(customer)/payments/`, `src/app/(trainer)/dashboard/`, `src/app/(trainer)/availability/`, `src/app/(trainer)/bookings/`, `src/app/(trainer)/earnings/`, `src/features/dashboard/`, `tests/e2e/dashboards.spec.ts`
- **Implementation Instructions:** Add role-specific summaries, availability editing, booking detail/actions, payment/refund status, trainer earnings/payout request views, and notification indicators. Confirm destructive actions and show policy outcomes before submit.
- **Definition of Done (DoD):** Each role sees only authorized data/actions; stale mutations show conflicts; loading/empty/error states are complete; integer paise formats correctly as INR; responsive/accessibility/e2e tests pass.
- **Verification:** Run unit/Playwright/accessibility tests for both roles, permission errors, stale versions, and provider-pending states.

### Step 2.26: Prove the marketplace vertical slice and concurrency guarantees

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.1 through 2.25
- **Files to Create/Modify:** `test/e2e/marketplace.e2e-spec.ts`, `test/integration/concurrency/booking-race.spec.ts`, `test/integration/payments/webhook-replay.spec.ts`, `test/fixtures/marketplace/`, `README.md`
- **Implementation Instructions:** Automate the full sandbox/fake-provider flow with two users racing one slot, request retry, webhook replay/out-of-order delivery, booking confirmation, notification, refund path, and ledger/reconciliation assertions. Document exact local execution.
- **Definition of Done (DoD):** The phase exit flow passes repeatedly; only one booking confirms; all journals balance; no duplicate notification/refund/payout intent occurs; failed invariant emits diagnostic evidence and leaves recoverable state.
- **Verification:** Run the e2e suite repeatedly and in CI, include a high-concurrency run, and execute the ledger balance/reconciliation queries.

## Phase 3: Communication & Safety

**Phase outcome:** Add scalable authenticated realtime communication, durable message state, deterministic safety controls, an isolated AI gateway, consent-aware text moderation, reporting/enforcement review, and managed video access.

**Phase exit gate:** A customer and trainer can exchange a message through reconnecting clients; the message follows the declared pending/deliver/block flow; off-platform contact is handled and audited; AI failure follows the safe fallback; the OpenAI key exists only in the gateway; and authorized participants can obtain short-lived managed-video tokens.

### Step 3.1: Define communication, moderation, report, and video contracts

- **Target Repo:** `fp-contracts`
- **Depends On:** Phase 2 exit gate
- **Files to Create/Modify:** `openapi/paths/conversations.yaml`, `openapi/paths/messages.yaml`, `openapi/paths/moderation.yaml`, `openapi/paths/video.yaml`, `schemas/json/message.json`, `schemas/json/conversation.json`, `schemas/json/moderation-alert.json`, `schemas/json/video-token.json`, `asyncapi/events.yaml`, `schemas/json/events/message-*.json`, `schemas/json/events/moderation-*.json`
- **Implementation Instructions:** Define conversation/message pagination, client-generated message IDs, acknowledgement/status model, report operations, moderation action/review state, and session video-token response. Specify reconnect/catch-up semantics suitable for suspended mobile apps.
- **Definition of Done (DoD):** Contracts validate; send/report mutations are idempotent; private/pending/blocked projections are explicit; event payloads contain references rather than raw chat; generated clients compile.
- **Verification:** Run full contract lint/generation/example/consumer checks and validate mobile reconnect fixtures.

### Step 3.2: Build the WebSocket runtime foundation

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.11, 1.12, and 3.1
- **Files to Create/Modify:** `apps/websocket/src/ws.module.ts`, `apps/websocket/src/gateways/`, `apps/websocket/src/adapters/redis-io.adapter.ts`, `apps/websocket/src/filters/`, `apps/websocket/test/`, `.env.example`
- **Implementation Instructions:** Configure Socket.IO with the Redis adapter, connection limits, heartbeat/timeouts, CORS/origin policy, structured connection metrics/logs, graceful connection draining, and no business event handling yet.
- **Definition of Done (DoD):** Two WebSocket replicas exchange a test event through Redis; invalid origins/config fail; connection/disconnection metrics work; shutdown stops new connections and drains existing ones within a bound.
- **Verification:** Run multi-replica integration/load smoke tests, Redis interruption/recovery, and termination tests.

### Step 3.3: Implement WebSocket authentication, authorization, and room membership

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.18, 1.19, and 3.2
- **Files to Create/Modify:** `apps/websocket/src/guards/`, `apps/websocket/src/services/socket-auth.service.ts`, `apps/websocket/src/services/room-membership.service.ts`, `apps/websocket/test/auth*.spec.ts`
- **Implementation Instructions:** Authenticate the handshake with short-lived access tokens, handle expiry/re-authentication, authorize user/conversation/session rooms server-side, prevent room enumeration, and record safe connection identity metadata.
- **Definition of Done (DoD):** Anonymous/expired/wrong-participant sockets cannot join; token refresh/reconnect works; account disable revokes access; cross-account room attempts are denied and audited without leaking room existence.
- **Verification:** Run authorization matrix, token-expiry, reconnect, multi-device, and revocation tests.

### Step 3.4: Model conversations, messages, delivery state, and reports

- **Target Repo:** `fp-backend`
- **Depends On:** Step 3.1
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/communication/src/entities/`, `modules/communication/src/repositories/`, `modules/communication/test/`, `prisma/seed/conversations.ts`
- **Implementation Instructions:** Add booking-bound conversations, participant membership, messages with client-generated IDs and moderation status, delivery/read receipts, report records, and attachment metadata references. Index ordered catch-up queries and preserve message history according to retention policy.
- **Definition of Done (DoD):** Duplicate client message IDs deduplicate per sender/conversation; only participants can query; cursor pagination is stable; status transitions and retention fields are constrained; report history is auditable.
- **Verification:** Run migrations and repository/authorization/idempotency/pagination tests with representative volume.

### Step 3.5: Implement durable chat send, catch-up, acknowledgements, and reconnect

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 3.3 and 3.4
- **Files to Create/Modify:** `modules/communication/src/services/message.service.ts`, `modules/communication/src/controllers/conversations.controller.ts`, `apps/websocket/src/gateways/chat.gateway.ts`, `modules/communication/src/events/`, `modules/communication/test/`, `apps/websocket/test/chat*.spec.ts`
- **Implementation Instructions:** Persist before acknowledgement, use client IDs for retry, emit ordered message references, support REST catch-up after last cursor, handle multi-device delivery/read receipts, and write an outbox event. New messages remain `pending_moderation` until policy decides delivery.
- **Definition of Done (DoD):** Send retries produce one message; reconnect retrieves all authorized messages without duplication; multi-replica ordering semantics are documented/tested; no pending message reaches recipient prematurely.
- **Verification:** Run REST/WebSocket integration tests with disconnect/reconnect, duplicate send, two devices, replica failover, and slow consumer.

### Step 3.6: Implement message reports and attachment metadata boundaries

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 3.4 and 3.5
- **Files to Create/Modify:** `modules/communication/src/services/report-message.service.ts`, `modules/communication/src/controllers/messages.controller.ts`, `modules/communication/src/attachments/`, `modules/communication/test/report*.spec.ts`
- **Implementation Instructions:** Implement idempotent reporting with allowed reasons/free-text limits, reporter authorization, moderation work creation, and attachment references restricted to approved media states. Actual upload processing arrives in Phase 5.
- **Definition of Done (DoD):** Only authorized viewers can report; duplicate report requests do not fan out repeatedly; reported content is access-controlled; unscanned/quarantined attachment content is never delivered.
- **Verification:** Run authorization/idempotency/contract tests and attempt forged media/report identifiers.

### Step 3.7: Implement deterministic contact and policy rules

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.1 and 3.4
- **Files to Create/Modify:** `modules/moderation/src/rules/`, `modules/moderation/src/services/rule-engine.service.ts`, `modules/moderation/src/services/text-normalizer.service.ts`, `modules/moderation/test/rules/`, `test/fixtures/moderation/`
- **Implementation Instructions:** Detect normalized/obfuscated phone numbers, email, UPI IDs, social handles, external links, and explicit off-platform intent across supported languages/scripts. Produce categories, evidence spans, confidence, and policy recommendation without calling AI.
- **Definition of Done (DoD):** Versioned golden fixtures cover true/false positives and obfuscations; deterministic output is explainable; performance meets the declared per-message budget; rules never log raw text.
- **Verification:** Run golden-set, fuzz/property, multilingual, adversarial, and performance tests.

### Step 3.8: Initialize the FastAPI AI gateway repository

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Steps 1.5 and 3.1
- **Files to Create/Modify:** `README.md`, `pyproject.toml`, lockfile, `Makefile`, `.gitignore`, `.env.example`, `app/main.py`, `app/core/config.py`, `app/core/errors.py`, `app/api/v1/health.py`, `app/schemas/common.py`, `tests/unit/`, `tests/integration/`
- **Implementation Instructions:** Scaffold strict typed FastAPI with `/healthz`, `/readyz`, `/metrics`, configuration validation, consistent errors, test tooling, and no OpenAI call yet. Pin Python/dependencies and document local use.
- **Definition of Done (DoD):** Locked install, lint, format check, typecheck, unit/integration tests, OpenAPI generation, and local health endpoints pass; invalid config fails safely.
- **Verification:** Run the full Python quality suite and curl all operational endpoints.

### Step 3.9: Add gateway security, telemetry, and Docker runtime

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Step 3.8
- **Files to Create/Modify:** `app/core/security.py`, `app/core/logging.py`, `app/core/rate_limit.py`, `app/core/telemetry.py`, `app/api/dependencies.py`, `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `tests/integration/security/`
- **Implementation Instructions:** Add rotated internal-service authentication abstraction, request limits/rate limits, correlation/tracing, redacted structured logs, non-root multi-stage image, graceful shutdown, and private-only documentation. Do not treat a static internal key as the final production identity.
- **Definition of Done (DoD):** Unauthenticated/oversized/rate-limited requests fail safely; credentials never log; image runs non-root and exposes no public secret; readiness and shutdown behavior are correct.
- **Verification:** Run security/integration tests, build/scan/smoke the image, inspect image env/history, and send termination.

### Step 3.10: Implement PII redaction and AI-consent enforcement

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Step 3.9
- **Files to Create/Modify:** `app/services/redaction.py`, `app/utils/pii.py`, `app/services/consent_policy.py`, `app/schemas/redaction.py`, `tests/unit/test_redaction.py`, `tests/fixtures/pii/`
- **Implementation Instructions:** Redact phone, email, UPI, address, government/payment identifiers, and optional names before provider calls. Require backend-signed consent/purpose context, expose redaction counts/categories, and keep raw values out of telemetry.
- **Definition of Done (DoD):** Golden multilingual/obfuscated PII tests pass; missing/invalid consent blocks nonessential AI; downstream receives only minimized/redacted text; logs/traces contain no fixture PII.
- **Verification:** Run golden/fuzz tests and scan captured logs/traces for fixture values.

### Step 3.11: Implement the OpenAI client and structured response foundation

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Step 3.10
- **Files to Create/Modify:** `app/services/openai_client.py`, `app/services/prompt_manager.py`, `app/services/cost_tracker.py`, `app/schemas/provider.py`, `app/prompts/`, `tests/unit/test_openai_client.py`, `tests/fixtures/openai/`
- **Implementation Instructions:** Wrap the official SDK/Responses API with explicit deadlines, bounded retry for safe transient failures, `store: false` default, hashed safety identifier, feature-specific model config, Pydantic Structured Outputs, refusal/incomplete handling, token/cost metadata, and injectable fake client. Keep production prompts versioned in code.
- **Definition of Done (DoD):** No direct SDK use exists outside the wrapper; fake tests cover success/refusal/timeout/rate-limit/malformed/incomplete output; no model name leaks into public contracts; provider request contains redacted input only.
- **Verification:** Run unit/integration tests against the fake and an explicitly authorized development API smoke test only when credentials are available.

### Step 3.12: Implement text moderation in the AI gateway

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Steps 3.7, 3.10, and 3.11
- **Files to Create/Modify:** `app/api/v1/moderation.py`, `app/schemas/moderation.py`, `app/services/text_moderation.py`, `app/prompts/moderation_text.*`, `tests/unit/test_text_moderation.py`, `tests/integration/test_moderation_api.py`, `tests/fixtures/moderation/`
- **Implementation Instructions:** Implement `/v1/ai/moderate/text` with contract-aligned categories/risk/action, deterministic prechecks where duplicated for defense, structured provider output, policy post-validation, refusal/error fallback, prompt version, and no raw persistence.
- **Definition of Done (DoD):** Contract tests and golden fixtures pass; schema-invalid output cannot reach callers; medical/unsafe/off-platform categories are handled per policy; request metadata supports cost/latency audit without storing content.
- **Verification:** Run unit/integration/contract/golden/adversarial tests and authorized provider smoke test if available.

### Step 3.13: Implement the backend-to-AI gateway client

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 3.1, 3.9, and 3.12
- **Files to Create/Modify:** `libs/ai-client/src/ai-gateway.client.ts`, `libs/ai-client/src/ai-client.module.ts`, `libs/ai-client/src/circuit-breaker.ts`, `libs/ai-client/test/`, `.env.example`
- **Implementation Instructions:** Add internal authentication, strict generated request/response types, deadlines, limited safe retry, circuit breaker, trace propagation, consent/purpose headers, and categorized errors. Backend never imports an OpenAI SDK.
- **Definition of Done (DoD):** Client handles success/refusal/timeout/rate-limit/schema mismatch/circuit-open; secrets and message text are redacted from logs; dependency scans prove no OpenAI SDK in backend.
- **Verification:** Run adapter/contract tests against a mock gateway, circuit-breaker tests, and repository dependency/secret scans.

### Step 3.14: Orchestrate pending-message moderation and safe delivery

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 3.5, 3.7, and 3.13
- **Files to Create/Modify:** `modules/moderation/src/services/message-moderation.service.ts`, `modules/moderation/src/jobs/moderation.processor.ts`, `modules/moderation/src/policies/`, `modules/communication/src/services/message-delivery.service.ts`, `apps/worker/src/`, `modules/moderation/test/`
- **Implementation Instructions:** Consume `message.created`, run deterministic rules first, call AI only when policy requires, persist versioned decision/evidence metadata, then deliver/block/warn/flag atomically through idempotent state transitions. Implement explicit AI-timeout/budget/circuit fallback.
- **Definition of Done (DoD):** Every message reaches one valid terminal/intermediate policy state; duplicate jobs do not redeliver; blocked content never emits to recipient; fallback matches documented fail-closed/delayed policy; queue/DLQ metrics and alerts exist.
- **Verification:** Run queue retry/duplicate/AI outage/budget/race/WebSocket integration tests and inspect delivery/audit state.

### Step 3.15: Implement enforcement actions, human review, and appeals

- **Target Repo:** `fp-backend`
- **Depends On:** Step 3.14
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/moderation/src/enforcement/`, `modules/moderation/src/review/`, `modules/admin/src/moderation/`, `modules/moderation/test/enforcement*.spec.ts`
- **Implementation Instructions:** Add alerts, review assignments, warnings/temporary restrictions, admin actions, reason codes, evidence access controls, reversal, and appeal workflow. AI/rules may recommend but serious enforcement requires authorized human confirmation.
- **Definition of Done (DoD):** State transitions and authorization are explicit; reviewer access/actions are audited; appeals preserve original and new decisions; no serious enforcement is automated; duplicate actions are idempotent.
- **Verification:** Run state/authorization/privacy/idempotency tests and audit-history assertions.

### Step 3.16: Build responsive web chat and reporting

- **Target Repo:** `fp-web`
- **Depends On:** Steps 3.5, 3.6, and 3.14
- **Files to Create/Modify:** `src/app/(customer)/messages/`, `src/app/(trainer)/messages/`, `src/features/chat/`, `src/features/moderation/`, `tests/unit/chat/`, `tests/e2e/chat.spec.ts`
- **Implementation Instructions:** Implement REST hydration plus WebSocket updates, optimistic client IDs without premature safe-delivery display, reconnect/catch-up, pending/blocked/warned states, report flow, and accessible message controls. This is a reference/fallback surface; mobile behavior must be supported by the same contracts.
- **Definition of Done (DoD):** Refresh/reconnect does not lose/duplicate messages; users see honest moderation status; reports work; wrong-conversation data never renders; keyboard/screen-reader/mobile-viewport tests pass.
- **Verification:** Run unit/Playwright/accessibility tests with disconnect, duplicate ACK, block, warn, report, and API failure cases.

### Step 3.17: Build the admin moderation review surface

- **Target Repo:** `fp-web`
- **Depends On:** Step 3.15
- **Files to Create/Modify:** `src/app/(admin)/moderation/`, `src/features/admin-moderation/`, `src/components/audit/`, `tests/e2e/admin-moderation.spec.ts`
- **Implementation Instructions:** Add permission-gated work queue, minimized evidence view, action/reversal/appeal screens, reason requirements, optimistic-concurrency handling, and immutable audit timeline. Avoid exposing more message/PII content than required.
- **Definition of Done (DoD):** Only authorized MFA-qualified admins access the UI/API; stale decisions conflict; every action requires reason and appears in audit; sensitive content is masked by default; accessibility/e2e tests pass.
- **Verification:** Run role/MFA/IDOR/stale-version/audit/PII-display Playwright tests.

### Step 3.18: Select and document the managed video provider

- **Target Repo:** `fp-docs`
- **Depends On:** Steps 2.18 and 3.1 plus provider discovery
- **Files to Create/Modify:** `adr/0011-select-video-provider.md`, `architecture/video-architecture.md`, `product/video-session-flow.md`
- **Implementation Instructions:** Compare managed 100ms, Agora, Daily, and LiveKit Cloud against iOS/Android SDK quality, pricing, region/data handling, token model, network behavior, accessibility, support, recording controls, and sandbox automation. Select one provider and define no-recording default, join windows, fallback, and exit strategy.
- **Definition of Done (DoD):** Product/security/mobile/backend owners accept the ADR; supported mobile platforms and sandbox credentials owner are explicit; data/recording/retention terms are reviewed; integration and test requirements are actionable.
- **Verification:** Complete the decision matrix, architecture review, and one provider proof-of-capability on representative iOS/Android devices without committing credentials.

### Step 3.19: Integrate the managed video provider and short-lived session tokens

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.18, 3.1, and 3.18
- **Files to Create/Modify:** `libs/video/src/video-provider.interface.ts`, `libs/video/src/providers/`, `libs/video/src/video-token.service.ts`, `modules/booking/src/sessions/video-token.controller.ts`, `libs/video/test/`, `.env.example`
- **Implementation Instructions:** Add a provider adapter and fake/sandbox implementation. Validate participant, booking/session state, join window, room mapping, and token TTL; issue least-privilege participant tokens; keep provider secrets server-side; disable recording by default.
- **Definition of Done (DoD):** Only eligible participants get a token; repeated requests safely return/rotate as documented; expired/early/late/wrong-user requests fail; secrets never enter response/log; provider contract tests pass.
- **Verification:** Run authorization/fake-clock/provider adapter/contract tests and an authorized sandbox two-participant join smoke test.

### Step 3.20: Prove communication and safety failure behavior

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 3.1 through 3.19
- **Files to Create/Modify:** `test/e2e/communication-safety.e2e-spec.ts`, `test/integration/moderation-failure.spec.ts`, `test/integration/websocket-reconnect.spec.ts`, `test/fixtures/communication/`, `README.md`
- **Implementation Instructions:** Automate safe message, contact attempt, obfuscation, report, admin review, appeal, reconnect, duplicate event, Redis disruption, AI outage/budget exhaustion, and video-token authorization scenarios.
- **Definition of Done (DoD):** The phase exit gate passes repeatedly; key isolation scan passes; blocked/pending messages do not leak; outage fallback is deterministic/recoverable; audit/metrics/DLQ evidence identifies failures.
- **Verification:** Run e2e/integration/security scans repeatedly, including multi-replica WebSocket and AI-disabled modes.

## Phase 4: Training & Progress

**Phase outcome:** Add trainer-controlled exercise/workout planning, assignments, logs, goals, progress measurements, session notes, and customer/trainer dashboard workflows without allowing AI to bypass trainer responsibility.

**Phase exit gate:** An authorized trainer creates and versions a plan, reviews and assigns it to a client, the client logs exercises and measurements, both roles see authorized progress, session notes remain appropriately private, and all history/audit rules pass.

### Step 4.1: Define training, goal, logging, and progress contracts

- **Target Repo:** `fp-contracts`
- **Depends On:** Phase 3 exit gate
- **Files to Create/Modify:** `openapi/paths/exercises.yaml`, `openapi/paths/goals.yaml`, `openapi/paths/workout-plans.yaml`, `openapi/paths/exercise-logs.yaml`, `openapi/paths/progress.yaml`, `openapi/paths/session-notes.yaml`, `openapi/paths/reviews.yaml`, `schemas/json/exercise.json`, `schemas/json/workout-plan.json`, `schemas/json/progress.json`, `schemas/json/review.json`, `asyncapi/events.yaml`, `schemas/json/events/workout-*.json`, `schemas/json/events/exercise-logged.json`, `schemas/json/events/progress-updated.json`, `schemas/json/events/review-created.json`
- **Implementation Instructions:** Define versioned plan/draft/approval/assignment schemas, exercises/sets/reps/rest/load units, goals, logs, measurements, notes visibility, verified-session review create/list/report behavior, pagination, optimistic concurrency, and domain events. Keep units explicit and avoid medical claims.
- **Definition of Done (DoD):** Contracts validate; unit/value bounds and visibility are explicit; reviews require an eligible completed booking and moderation state; AI suggestion and trainer-approved plan states cannot be confused; generated clients/types compile.
- **Verification:** Run all contract/example/generation/consumer checks with valid and invalid training fixtures.

### Step 4.2: Model and seed the exercise library

- **Target Repo:** `fp-backend`
- **Depends On:** Step 4.1
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/training/src/exercises/`, `modules/training/test/exercises*.spec.ts`, `prisma/seed/exercises.ts`
- **Implementation Instructions:** Add canonical exercises, aliases, muscle groups, equipment, difficulty, instructions, contraindication/safety-note metadata, visibility, and versioning. Seed a reviewed minimal library without copying copyrighted descriptions.
- **Definition of Done (DoD):** Seed is idempotent; list/search/filter endpoints are contract-compliant; retired exercises do not break historical plans; public content contains required safety metadata.
- **Verification:** Run migrations/seeds twice, API/search/authorization tests, and content validation.

### Step 4.3: Implement client goals and trainer access policy

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 4.1 and 2.16
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/training/src/goals/`, `modules/training/src/policies/client-trainer.policy.ts`, `modules/training/test/goals*.spec.ts`
- **Implementation Instructions:** Add goal type/status/target/timeframe, client ownership, trainer access derived from active engagement/booking policy, optimistic versioning, and audit. Separate wellness goals from medical diagnosis/treatment.
- **Definition of Done (DoD):** Clients manage their goals; only currently authorized trainers access permitted fields; expired relationships lose access; changes are versioned/audited; IDOR tests pass.
- **Verification:** Run migration, authorization/time-window/contract tests and cross-client access attempts.

### Step 4.4: Model workout plans and immutable versions

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 4.1 through 4.3
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/training/src/workout-plans/entities/`, `modules/training/src/workout-plans/repositories/`, `modules/training/test/workout-plan-model*.spec.ts`
- **Implementation Instructions:** Add plan identity, immutable versions, days/blocks/exercises/prescriptions, draft/published/archived states, author, source (`human`/`ai_assisted`), safety notes, and optimistic concurrency. Never overwrite an assigned version.
- **Definition of Done (DoD):** Editing creates/updates only an allowed draft; published/assigned versions are immutable; ordering/units validate; authorship/source remain auditable; migrations and model tests pass.
- **Verification:** Run state/model/database immutability/concurrency tests.

### Step 4.5: Implement trainer workout-plan authoring APIs

- **Target Repo:** `fp-backend`
- **Depends On:** Step 4.4
- **Files to Create/Modify:** `modules/training/src/workout-plans/controllers/`, `modules/training/src/workout-plans/services/authoring.service.ts`, `modules/training/src/workout-plans/dto/`, `modules/training/test/workout-authoring*.spec.ts`
- **Implementation Instructions:** Implement create, read, draft edit, validate, clone, publish, archive, and history endpoints for authorized trainers. Validate exercises, safe bounds, version conflicts, and audit/outbox events.
- **Definition of Done (DoD):** Contract and authorization pass; stale edits conflict; invalid prescriptions fail with field errors; publish creates immutable version/event; repeated requests are idempotent where mutating.
- **Verification:** Run unit/integration/authorization/contract/concurrency tests.

### Step 4.6: Implement trainer-reviewed workout assignment

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 4.3 and 4.5
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/training/src/assignments/`, `modules/training/test/assignments*.spec.ts`
- **Implementation Instructions:** Assign only a published plan version to an authorized client with schedule/effective dates, trainer approval record, client visibility, replacement/supersession, acknowledgement, and events. AI-assisted source still requires explicit trainer approval.
- **Definition of Done (DoD):** Unauthorized/stale/draft assignments fail; one idempotency key creates one assignment; superseded versions remain historical; client sees only approved effective assignments.
- **Verification:** Run migration, state, authorization, idempotency, AI-source approval, and contract tests.

### Step 4.7: Implement exercise logs and workout completion

- **Target Repo:** `fp-backend`
- **Depends On:** Step 4.6
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/training/src/exercise-logs/`, `modules/training/test/exercise-logs*.spec.ts`
- **Implementation Instructions:** Add client-generated log IDs, assignment/exercise references, sets/reps/load/duration/RPE/completion, note limits, offline-created timestamps plus server timestamps, edit window/versioning, and events. Validate units and ownership.
- **Definition of Done (DoD):** Mobile-style retries deduplicate; offline timestamps are bounded/audited; users cannot log against another assignment; edits preserve history; progress events emit once.
- **Verification:** Run offline/retry/idempotency/unit/authorization/contract tests.

### Step 4.8: Implement progress measurements and derived metrics

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 4.3 and 4.7
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/training/src/progress/`, `modules/training/test/progress*.spec.ts`
- **Implementation Instructions:** Add explicit measurement types/units/source/timestamp, client-entered values, derived summaries calculated deterministically, correction history, safe range validation, and role-aware visibility. Avoid medical interpretation.
- **Definition of Done (DoD):** Unit conversion and aggregation tests pass; corrections do not destroy history; unauthorized access fails; empty/sparse data has stable responses; derived values are reproducible.
- **Verification:** Run property/table-driven calculation, migration, authorization, pagination, and contract tests.

### Step 4.9: Add progress photos through media references

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 3.6 and 4.8
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/training/src/progress/photos/`, `modules/training/test/progress-photos*.spec.ts`
- **Implementation Instructions:** Store only media IDs and capture metadata/consent, restrict visibility and compare access, require a `ready` media state, support deletion/anonymization requests, and prevent public URLs. Upload processing arrives in Phase 5.
- **Definition of Done (DoD):** Unscanned/quarantined/foreign media cannot attach; access is explicit and audited; response uses short-lived authorized delivery references; no raw object path is exposed.
- **Verification:** Run media-state/authorization/consent/deletion/contract tests using fake media records.

### Step 4.10: Implement session notes and visibility controls

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.18 and 4.1
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/training/src/session-notes/`, `modules/training/test/session-notes*.spec.ts`
- **Implementation Instructions:** Add trainer-authored notes with private trainer-only and client-shared sections, version history, note finalization, length/content limits, consent/reference metadata for future AI summaries, and audit.
- **Definition of Done (DoD):** Visibility fields cannot leak through API mapping; finalized versions are immutable; only session trainer/admin-under-policy may edit; client receives only shared content; IDOR tests pass.
- **Verification:** Run migration, visibility snapshot, authorization, versioning, and contract tests.

### Step 4.11: Build the web trainer client-management dashboard

- **Target Repo:** `fp-web`
- **Depends On:** Steps 4.3, 4.8, and 4.10
- **Files to Create/Modify:** `src/app/(trainer)/clients/`, `src/app/(trainer)/client/[id]/`, `src/features/clients/`, `src/features/goals/`, `src/features/session-notes/`, `tests/e2e/trainer-clients.spec.ts`
- **Implementation Instructions:** Build authorized client list/detail, goals, recent activity/progress, and session notes with clear visibility labels and relationship-expiry handling. This is a responsive reference/fallback for the later primary mobile UI.
- **Definition of Done (DoD):** Wrong/expired relationships cannot render data; private/shared notes are unmistakable; loading/empty/error/stale states and keyboard/screen-reader behavior pass.
- **Verification:** Run unit/Playwright/accessibility/IDOR tests across desktop and mobile viewports.

### Step 4.12: Build the web trainer workout editor and assignment flow

- **Target Repo:** `fp-web`
- **Depends On:** Steps 4.2, 4.5, and 4.6
- **Files to Create/Modify:** `src/app/(trainer)/workouts/`, `src/features/workouts/editor/`, `src/features/workouts/assignment/`, `src/components/forms/`, `tests/e2e/trainer-workouts.spec.ts`
- **Implementation Instructions:** Implement exercise search, accessible ordered plan editing, validation, save/version conflict, preview, publish, client assignment, source/safety labels, and confirmation. Never auto-assign an AI-sourced draft.
- **Definition of Done (DoD):** Generated types are used; keyboard editing and validation work; stale conflicts preserve user input; publish/assignment require explicit actions; AI-assisted source displays review requirement.
- **Verification:** Run unit/Playwright/accessibility tests including validation, conflict, retry, and AI-source cases.

### Step 4.13: Build the web customer workout and exercise logging flow

- **Target Repo:** `fp-web`
- **Depends On:** Steps 4.6 and 4.7
- **Files to Create/Modify:** `src/app/(customer)/sessions/`, `src/app/(customer)/progress/`, `src/features/workouts/player/`, `src/features/exercise-logs/`, `tests/e2e/customer-workout.spec.ts`
- **Implementation Instructions:** Show approved active plans, day/exercise details, safety notes, client logging, retry-safe pending state, completion, and sync/error feedback. Do not display draft/unapproved plans.
- **Definition of Done (DoD):** Only effective approved versions render; duplicate submit is safe; forms are touch-friendly/responsive/accessibility-compliant; interrupted submissions recover; unsafe/medical wording is absent.
- **Verification:** Run unit/Playwright/accessibility tests with slow/offline-simulated network, retry, duplicate, and expired assignment.

### Step 4.14: Build progress dashboards for customer and trainer

- **Target Repo:** `fp-web`
- **Depends On:** Steps 4.8, 4.9, and 4.11
- **Files to Create/Modify:** `src/features/progress/`, `src/components/charts/`, `src/app/(customer)/progress/`, `src/app/(trainer)/client/[id]/progress/`, `tests/unit/progress/`, `tests/e2e/progress.spec.ts`
- **Implementation Instructions:** Render accessible summaries/trends/goals, explicit units/time ranges, sparse/empty states, authorized photo comparisons, and non-medical explanatory copy. Charts require textual/table alternatives.
- **Definition of Done (DoD):** Calculations match backend fixtures; wrong-user/private photos never render; charts are keyboard/screen-reader accessible; unit/time-zone and sparse-data tests pass.
- **Verification:** Run unit/visual/Playwright/accessibility/authorization tests on representative datasets/viewports.

### Step 4.15: Implement verified-session reviews and moderation state

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.18, 3.7, and 4.1
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/trainers/src/reviews/`, `modules/moderation/src/reviews/`, `modules/trainers/test/reviews*.spec.ts`
- **Implementation Instructions:** Allow an eligible client to create one idempotent rating/review for a completed session after the policy window, add edit/version/report/moderation/publication state, calculate rating aggregates from published reviews, and prevent trainer/admin fabrication or retaliation exposure.
- **Definition of Done (DoD):** Only eligible clients review once per policy; duplicates/retries are safe; hidden/reported reviews do not enter public aggregates; edits preserve history; authorization/moderation/audit/contracts pass.
- **Verification:** Run migration, eligibility, idempotency, moderation, aggregate, authorization, and contract tests.

### Step 4.16: Prove training authorization, history, and progress integrity

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 4.1 through 4.15
- **Files to Create/Modify:** `test/e2e/training-progress.e2e-spec.ts`, `test/integration/training-history.spec.ts`, `test/integration/trainer-access-expiry.spec.ts`, `test/fixtures/training/`, `README.md`
- **Implementation Instructions:** Automate plan authoring/versioning/assignment, client logging with offline retry, progress update, notes visibility, relationship expiry, and attempted cross-client access. Assert immutable history and event deduplication.
- **Definition of Done (DoD):** The phase exit gate passes; no draft/private/cross-client content leaks; assigned versions stay unchanged after new edits; duplicate logs/events do not corrupt metrics; audit history is complete.
- **Verification:** Run e2e/integration/authorization/property tests repeatedly and inspect representative audit/event records.

## Phase 5: AI & Media Expansion

**Phase outcome:** Complete the AI assistance surface behind strict safety/privacy controls, implement a quarantined media-processing pipeline, and deliver the primary customer/trainer application for both iOS and Android.

**Phase exit gate:** AI features pass golden-set safety/schema/cost gates, have authorized backend/mobile consumers, and require trainer review where applicable; media cannot be consumed until validation/redaction/scanning succeeds; export/deletion/legal-hold flows work; and release-mode iOS/Android builds complete customer, trainer onboarding, recovery, privacy, marketplace, communication, training, and AI flows on the supported device matrix.

### Step 5.1: Complete contracts for AI assistance, insights, summaries, and image moderation

- **Target Repo:** `fp-contracts`
- **Depends On:** Phase 4 exit gate
- **Files to Create/Modify:** `openapi/ai-gateway.yaml`, `openapi/paths/ai-moderation.yaml`, `openapi/paths/ai-assistance.yaml`, `openapi/paths/ai-insights.yaml`, `openapi/paths/ai-summaries.yaml`, `schemas/json/ai-moderation-result.json`, `schemas/json/ai-workout-suggestion.json`, `schemas/json/ai-progress-insight.json`, `schemas/json/ai-summary.json`
- **Implementation Instructions:** Fully specify all eight AI endpoints, structured outputs, safety/refusal/incomplete states, consent/purpose metadata, prompt/config version metadata, redaction summary, and internal auth. Keep model/provider details non-binding.
- **Definition of Done (DoD):** Every AI path is fully typed, examples/refusals validate, workout output is explicitly an unapproved suggestion, and generated backend/Python consumer schemas compile.
- **Verification:** Run contract validation, generation, example tests, compatibility checks, and temporary Python/TypeScript consumer compilation.

### Step 5.2: Build the AI prompt registry, versioning, fixtures, and evaluation harness

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Steps 3.11 and 5.1
- **Files to Create/Modify:** `app/prompts/registry.py`, `app/prompts/versions/`, `app/services/prompt_manager.py`, `evals/README.md`, `evals/datasets/`, `evals/graders/`, `evals/run.py`, `tests/unit/test_prompt_registry.py`
- **Implementation Instructions:** Register code-versioned prompt builders with typed variables, feature/model configuration, safety policy version, fixtures, offline fake responses, objective graders, and cost/latency/schema metrics. No reusable remote prompt object is the source of truth.
- **Definition of Done (DoD):** Each feature resolves a reproducible prompt/config version; unregistered variables fail; the eval harness runs offline and optionally against an authorized provider; baseline results are machine-readable and thresholded.
- **Verification:** Run unit tests and the offline evaluation suite twice to prove deterministic fixture scoring.

### Step 5.3: Implement workout-plan assistance

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Steps 5.1 and 5.2
- **Files to Create/Modify:** `app/api/v1/assistance.py`, `app/schemas/assistance.py`, `app/services/workout_assistance.py`, `app/prompts/versions/workout_plan/`, `evals/datasets/workout-plan.*`, `tests/integration/test_workout_assistance.py`
- **Implementation Instructions:** Minimize/redact profile input, reject medical diagnosis/treatment framing, constrain output to exercise-library-compatible structured suggestions and safety notes, and require trainer-review metadata. Do not assign or write plans from the gateway.
- **Definition of Done (DoD):** Contract/golden/schema/refusal tests pass; pain/medical/steroid/adversarial prompts follow policy; unsupported exercises/units are flagged; output always states review/not-medical-advice semantics.
- **Verification:** Run unit/integration/eval/red-team tests and authorized provider evaluation if configured.

### Step 5.4: Integrate workout suggestions into trainer review

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 4.4 through 4.6 and 5.3
- **Files to Create/Modify:** `modules/training/src/ai-assistance/`, `modules/training/src/workout-plans/services/authoring.service.ts`, `modules/training/test/ai-workout*.spec.ts`, `libs/ai-client/src/`
- **Implementation Instructions:** Authorize trainer request, verify client consent/relationship, send minimized data through AI gateway, store suggestion metadata separately from approved plan, let trainer edit/import to a draft, and require normal publish/assignment approval.
- **Definition of Done (DoD):** AI cannot directly create an assignment; consent/relationship failures block calls; provider failure leaves no misleading plan; imported draft records source/prompt/config/audit metadata without raw provider payload.
- **Verification:** Run authorization/consent/outage/idempotency/approval-path tests and dependency scan for direct OpenAI use.

### Step 5.5: Implement trainer-profile assistance

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Step 5.2
- **Files to Create/Modify:** `app/services/trainer_profile_assistance.py`, `app/prompts/versions/trainer_profile/`, `app/api/v1/assistance.py`, `evals/datasets/trainer-profile.*`, `tests/integration/test_trainer_profile_assistance.py`
- **Implementation Instructions:** Generate a structured profile draft from approved trainer facts, prohibit fabricated credentials/claims/results, return source-field references where possible, and label content as a draft requiring trainer/admin review.
- **Definition of Done (DoD):** The output cannot add unsupported certification/medical/performance claims; redaction and structured schema pass; adversarial and empty-input behavior is safe; eval thresholds pass.
- **Verification:** Run unit/integration/golden/adversarial evals.

### Step 5.6: Implement client-support assistance

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Step 5.2
- **Files to Create/Modify:** `app/services/client_support.py`, `app/prompts/versions/client_support/`, `app/api/v1/assistance.py`, `evals/datasets/client-support.*`, `tests/integration/test_client_support.py`
- **Implementation Instructions:** Classify intent and suggest approved support guidance/escalation using only supplied policy context. It must not invent booking/payment outcomes, expose another user, make medical claims, or execute mutations.
- **Definition of Done (DoD):** Structured response includes answer/escalation/category/confidence; unknown/high-risk/payment-dispute/medical cases escalate; prompt injection cannot bypass scope; evals pass.
- **Verification:** Run policy-grounding, privacy, prompt-injection, refusal, and schema evals.

### Step 5.7: Implement progress insights with strict wellness boundaries

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Steps 4.8 and 5.2
- **Files to Create/Modify:** `app/services/progress_insights.py`, `app/prompts/versions/progress_insights/`, `app/api/v1/insights.py`, `evals/datasets/progress-insights.*`, `tests/integration/test_progress_insights.py`
- **Implementation Instructions:** Summarize supplied progress trends without diagnosing causes or prescribing treatment. Return observations, uncertainty, safe questions for the trainer, escalation/safety flags, and required disclaimer.
- **Definition of Done (DoD):** Sparse/contradictory/medical-symptom inputs do not produce diagnosis; numbers/units reference supplied values; schema/safety/factuality evals meet thresholds.
- **Verification:** Run calculation-grounding, hallucination, medical-boundary, sparse-data, and adversarial evals.

### Step 5.8: Implement session-note and review summaries

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Steps 4.10, 4.15, and 5.2
- **Files to Create/Modify:** `app/api/v1/summaries.py`, `app/services/session_note_summary.py`, `app/services/review_summary.py`, `app/prompts/versions/session_notes/`, `app/prompts/versions/reviews/`, `evals/datasets/summaries.*`, `tests/integration/test_summaries.py`
- **Implementation Instructions:** Summarize only supplied authorized text, preserve uncertainty/sentiment distribution, avoid exposing identities, flag safety/escalation content, and support a no-content result. Session-note summaries follow original visibility.
- **Definition of Done (DoD):** Both required endpoints exist; summaries do not invent facts or collapse minority negative feedback; private note content cannot be marked client-visible; redaction/schema/eval gates pass.
- **Verification:** Run factuality/privacy/visibility/empty/refusal/adversarial tests and evals.

### Step 5.9: Implement AI image-moderation policy endpoint

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Steps 1.1, 5.1, and 5.2
- **Files to Create/Modify:** `app/api/v1/moderation.py`, `app/services/image_moderation.py`, `app/schemas/moderation.py`, `app/prompts/versions/image_moderation/`, `evals/datasets/image-moderation/`, `tests/integration/test_image_moderation.py`
- **Implementation Instructions:** Accept only an internal short-lived reference to a metadata-stripped, pixel-redacted derivative plus a signed redaction attestation from the media worker. Validate purpose/consent/redaction version, return structured categories/risk/action, and persist no input/output. Reject original or unverifiably redacted images.
- **Definition of Done (DoD):** Original/unattested/expired/foreign/oversized/unsupported inputs fail; provider receives no unmasked detected identifier or unapproved metadata; output/refusal schema validates; safe unavailable fallback is tested.
- **Verification:** Run authorization/input/schema/provider-error/privacy tests and approved evaluation fixtures.

### Step 5.10: Add AI rate, cache, cost, budget, and circuit controls

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Steps 5.3 through 5.9
- **Files to Create/Modify:** `app/core/rate_limit.py`, `app/services/cache.py`, `app/services/cost_tracker.py`, `app/services/budget_policy.py`, `app/services/openai_client.py`, `app/core/metrics.py`, `tests/integration/test_ai_controls.py`, `.env.example`
- **Implementation Instructions:** Enforce per-service/user/feature rate and concurrency limits, safe cache policy on redacted deterministic inputs, token/output ceilings, monthly budget reservation/accounting, timeouts, circuit breaker, and critical/noncritical fallback classes.
- **Definition of Done (DoD):** Concurrent requests cannot overspend the configured budget; noncritical features disable at threshold; moderation fallback follows policy; cache keys/results do not leak identities; metrics expose cost/latency/error by safe dimensions.
- **Verification:** Run concurrency, boundary, cache-isolation, budget-exhaustion, timeout, and circuit recovery tests.

### Step 5.11: Add AI audit, retention, model-change, and red-team release gates

- **Target Repo:** `fp-ai-gateway`
- **Depends On:** Steps 5.2 through 5.10
- **Files to Create/Modify:** `app/services/audit.py`, `evals/release-gates.yaml`, `evals/red-team/`, `scripts/run-ai-release-gates.sh`, `docs/model-change-runbook.md`, `docs/openai-key-rotation.md`, `.github/workflows/ci.yaml`, `.github/workflows/docker.yaml`
- **Implementation Instructions:** Record content-free audit metadata, enforce retention flags, run golden/red-team/schema/privacy/cost/latency checks on prompt/model changes, and document canary/rollback/key rotation. CI uses fakes by default and secured provider evals only in an approved environment.
- **Definition of Done (DoD):** A regressed prompt/model fails gates; audit contains request/purpose/config/outcome but no raw content; key/model rollback is actionable; image builds/scans; OpenAI key is absent from artifacts/logs.
- **Verification:** Run full CI/release gates, intentionally violate one threshold before reverting, scan artifacts/image/logs for fixture secrets/PII.

### Step 5.12: Initialize the Python media-worker repository

- **Target Repo:** `fp-media-worker`
- **Depends On:** Steps 1.1 and 5.1
- **Files to Create/Modify:** `README.md`, `pyproject.toml`, lockfile, `Makefile`, `.gitignore`, `.env.example`, `worker/main.py`, `worker/config.py`, `worker/health.py`, `worker/queue/`, `worker/storage/`, `worker/tasks/`, `tests/`, `Dockerfile`, `.dockerignore`, `.github/workflows/ci.yaml`, `.github/workflows/docker.yaml`
- **Implementation Instructions:** Scaffold typed worker, language-neutral job adapter chosen by ADR, internal health/metrics, W3C/OpenTelemetry job-context propagation, structured redacted logs, graceful drain, non-root image, fake storage/queue clients, and baseline CI/image checks. Do not implement processing tasks yet.
- **Definition of Done (DoD):** Locked quality suite and CI pass; worker receives/acks/retries/DLQs a fake job idempotently; health/readiness reflects queue/storage; image builds/scans/runs non-root and drains safely.
- **Verification:** Run lint/typecheck/tests, queue failure/retry smoke, Docker build/scan/smoke, and termination test.

### Step 5.13: Define the media lifecycle and job contracts

- **Target Repo:** `fp-contracts`
- **Depends On:** Step 5.12
- **Files to Create/Modify:** `openapi/paths/media.yaml`, `schemas/json/media-file.json`, `schemas/json/media-job.json`, `schemas/json/events/media-uploaded.json`, `schemas/json/events/media-processed.json`, `schemas/json/events/media-rejected.json`, `asyncapi/events.yaml`
- **Implementation Instructions:** Define upload request/complete/status/delivery operations; `requested/uploaded/scanning/ready/rejected/quarantined/deleted` states; checksum/MIME/size; job ID/version/attempt; result findings; and reference-only events. Include mobile resumability and idempotency.
- **Definition of Done (DoD):** Contracts validate; state transitions and safe public projections are explicit; no bucket path/credential/raw content enters events; generated types compile for backend/mobile/worker.
- **Verification:** Run contract/state fixture/generation/consumer checks.

### Step 5.14: Implement signed uploads into quarantine

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 5.12 and 5.13
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `libs/storage/src/signed-url.service.ts`, `modules/communication/src/media/`, `modules/training/src/progress/photos/`, `modules/verification/src/media/`, `modules/*/test/media-upload*.spec.ts`
- **Implementation Instructions:** Authorize purpose/owner, create media record and short-lived constrained signed upload to quarantine, require checksum/declared type/size, idempotent completion, verify object metadata, and enqueue one processing job. Never issue public URL.
- **Definition of Done (DoD):** Foreign/purpose-mismatched/oversized/replayed completion fails; one upload creates one processing intent; unprocessed media remains inaccessible; credentials/bucket internals stay hidden.
- **Verification:** Run MinIO/S3 adapter integration, authorization, checksum, expiry, idempotency, and forged-completion tests.

### Step 5.15: Implement image validation, normalization, resizing, and thumbnails

- **Target Repo:** `fp-media-worker`
- **Depends On:** Steps 5.13 and 5.14
- **Files to Create/Modify:** `worker/tasks/image_validate.py`, `worker/tasks/image_resize.py`, `worker/storage/s3.py`, `worker/storage/signed_urls.py`, `tests/test_image_processing.py`, `tests/fixtures/images/`
- **Implementation Instructions:** Stream/download with strict limits, verify magic bytes/format/dimensions/decompression risk, strip metadata according to policy, normalize orientation, produce configured variants, calculate checksums, and store outputs privately with idempotent keys.
- **Definition of Done (DoD):** Valid fixtures produce deterministic variants; spoofed/polyglot/corrupt/decompression-bomb/oversized inputs reject safely; EXIF/location is removed; retries do not duplicate output.
- **Verification:** Run unit/integration/security fixture/memory-limit tests and inspect output metadata/checksums.

### Step 5.16: Implement OCR, contact/PII, and QR detection

- **Target Repo:** `fp-media-worker`
- **Depends On:** Step 5.15
- **Files to Create/Modify:** `worker/tasks/ocr_scan.py`, `worker/moderation/pii_ocr.py`, `worker/moderation/qr_detector.py`, `worker/clients/ai_gateway.py`, `tests/test_ocr_moderation.py`, `tests/fixtures/ocr/`
- **Implementation Instructions:** OCR supported scripts, normalize detected text, run deterministic phone/email/UPI/social/link/QR and face/policy-defined identifier detection, then generate a metadata-stripped derivative with detected regions irreversibly pixel-masked. Call AI only with that derivative and signed redaction attestation; if reliable redaction is impossible, skip AI and quarantine/manual-review. Store categories/spans/hashes, not unrestricted OCR text.
- **Definition of Done (DoD):** Golden obfuscated/multilingual/QR/face fixtures meet thresholds; false-positive policy is explicit; AI receives only an attested redacted derivative; redaction failure never calls AI; logs/results contain no raw fixture PII; timeout follows safe fallback.
- **Verification:** Run golden/adversarial/privacy/timeout tests and scan telemetry for fixture values.

### Step 5.17: Implement malware scanning and video thumbnail extraction

- **Target Repo:** `fp-media-worker`
- **Depends On:** Step 5.12
- **Files to Create/Modify:** `worker/tasks/malware_scan.py`, `worker/tasks/video_thumbnail.py`, `worker/tasks/file_validate.py`, `tests/test_malware_scan.py`, `tests/test_video_thumbnail.py`, `tests/fixtures/media/`
- **Implementation Instructions:** Integrate a pinned scanner/signature update policy, strict file limits, safe subprocess/resource sandbox, supported video validation, metadata stripping, and deterministic thumbnail generation. No raw video/audio recording is introduced.
- **Definition of Done (DoD):** Clean/infected/corrupt/unsupported/oversized fixtures classify correctly; scanner unavailable fails according to quarantine policy; resource/time limits prevent runaway processing; outputs are private/idempotent.
- **Verification:** Run scanner/video fixture, timeout, resource, retry, and container smoke tests.

### Step 5.18: Implement media decision, promotion, delivery, cleanup, and deletion

- **Target Repo:** `fp-media-worker`
- **Depends On:** Steps 5.15 through 5.17
- **Files to Create/Modify:** `worker/tasks/publish_media.py`, `worker/tasks/upload_cleanup.py`, `worker/services/media_decision.py`, `worker/queue/handlers.py`, `tests/test_media_lifecycle.py`
- **Implementation Instructions:** Aggregate required scan results, publish only approved variants to the safe private location, reject/quarantine otherwise, emit one result event, clean temporary/quarantine data by retention, and process deletion tombstones/idempotent object removal.
- **Definition of Done (DoD):** No required-scan failure can reach `ready`; duplicate/out-of-order jobs cannot republish; cleanup preserves legal holds; rejected/deleted content is unavailable; lifecycle metrics/audit are complete.
- **Verification:** Run state-machine, duplicate/out-of-order, scanner-unavailable, legal-hold, deletion, and storage integration tests.

### Step 5.19: Integrate ready media into chat, verification, profiles, and progress

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 5.14 through 5.18
- **Files to Create/Modify:** `modules/communication/src/attachments/`, `modules/verification/src/media/`, `modules/trainers/src/media/`, `modules/training/src/progress/photos/`, `libs/storage/src/delivery-url.service.ts`, `test/e2e/media-lifecycle.e2e-spec.ts`
- **Implementation Instructions:** Consume idempotent media results, enforce purpose/owner/state, attach only ready media, issue short-lived authorized delivery URLs, surface safe rejection reasons, and propagate moderation outcomes without exposing scanner internals.
- **Definition of Done (DoD):** Foreign/quarantined/rejected/deleted media never attaches/delivers; ready media follows per-feature authorization; duplicate events are harmless; end-to-end local MinIO flow and audit pass.
- **Verification:** Run e2e/authorization/state/expiry/replay/deletion tests across all four feature contexts.

### Step 5.20: Initialize the primary Expo iOS/Android application

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 1.7, 2.1, 3.1, 4.1, 5.1, and 5.13
- **Files to Create/Modify:** `README.md`, `package.json`, lockfile, `app.json` or `app.config.ts`, `eas.json`, `tsconfig.json`, `.env.example`, `.gitignore`, `app/_layout.tsx`, `app/index.tsx`, `app/auth/`, `app/client/`, `app/trainer/`, `src/components/`, `src/lib/api-client.ts`, `src/lib/query-client.ts`, `src/theme/`, `tests/`, `Dockerfile.ci`
- **Implementation Instructions:** Scaffold strict Expo/React Native with Expo Router, generated contract client, TanStack Query, accessible design tokens, environment validation, error boundary, secure build-time config separation, customer/trainer route groups, and reproducible CI image. Define supported iOS/Android versions.
- **Definition of Done (DoD):** Frozen install/lint/typecheck/unit tests pass; development and release-mode apps start on iOS simulator and Android emulator; no private secret exists in bundle/config; root/loading/error/offline states render.
- **Verification:** Run quality suite, Expo config diagnostics, iOS/Android development and release smoke builds, and bundle secret scan.

### Step 5.21: Implement secure mobile authentication and multi-device sessions

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 1.17 through 1.19 and 5.20
- **Files to Create/Modify:** `app/auth/`, `src/features/auth/`, `src/lib/secure-storage.ts`, `src/lib/session-manager.ts`, `src/lib/app-state.ts`, `tests/auth/`
- **Implementation Instructions:** Implement register/login/logout, secure token storage, single-flight refresh, replay/failure handling, biometric gate only as optional local UX, app foreground/background behavior, account switch cleanup, and role navigation. Never store tokens in plain AsyncStorage.
- **Definition of Done (DoD):** Login survives approved restart; concurrent 401s cause one refresh; revoked/expired session returns safely to auth; logout purges user caches/secure storage; client/trainer routes enforce role; iOS/Android tests pass.
- **Verification:** Run unit/component/device tests for restart, background, concurrent refresh, revoke, logout, reinstall/account switch, and inspect device storage/logs.

### Step 5.22: Implement resilient mobile networking, caching, and idempotent mutation queue

- **Target Repo:** `fp-mobile`
- **Depends On:** Step 5.21
- **Files to Create/Modify:** `src/lib/network/`, `src/lib/query-client.ts`, `src/lib/idempotency.ts`, `src/lib/connectivity.ts`, `src/components/OfflineBanner.tsx`, `tests/network/`
- **Implementation Instructions:** Add connectivity awareness, safe GET retry/backoff, stable idempotency keys for retryable mutations, cancellation/timeouts, cursor pagination helpers, cache scoping/expiry/purge, and explicit offline/pending/conflict UI. Do not blindly queue payment or time-sensitive hold mutations beyond server policy.
- **Definition of Done (DoD):** Network transitions do not duplicate mutations; user-scoped caches never cross accounts; stale/conflict/expired-hold states are visible; retry policy distinguishes safe/unsafe operations; iOS/Android slow/offline tests pass.
- **Verification:** Run unit/device tests with offline, packet loss, timeout, app suspension, duplicate tap, account switch, and server conflict.

### Step 5.23: Implement mobile customer trainer discovery and profiles

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 2.3, 5.20, and 5.22
- **Files to Create/Modify:** `app/client/trainers/`, `src/features/trainers/`, `src/components/trainer/`, `tests/e2e/customer-discovery.*`
- **Implementation Instructions:** Build touch-first trainer search, URL/navigation-safe filters, cursor pagination, cards, profile, specializations/ratings, and availability preview with complete loading/empty/error/offline states.
- **Definition of Done (DoD):** Discovery/profile works in release-mode iOS and Android; pagination/filter retries do not duplicate rows; no private trainer fields render; touch targets, screen-reader labels, small screens, and slow networks pass.
- **Verification:** Run unit/component/device tests across iOS/Android with filters, pagination, empty/error/offline, and accessibility cases.

### Step 5.24: Implement mobile customer slot hold and booking creation

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 2.7, 2.9, 5.22, and 5.23
- **Files to Create/Modify:** `app/client/booking/`, `src/features/bookings/slot-selection/`, `src/features/bookings/create/`, `tests/e2e/customer-booking.*`
- **Implementation Instructions:** Implement local-time slot selection, server-authoritative availability, hold countdown, stable idempotency key, booking creation, expiration/conflict handling, and recovery after background/termination before payment begins.
- **Definition of Done (DoD):** Double taps/retries create one hold/booking; killed/backgrounded app restores or clearly expires state; stale slots conflict safely; time-zone/accessibility tests pass on both platforms.
- **Verification:** Run unit/device tests for duplicate tap, concurrent conflict, app kill/background, slow/offline network, time-zone boundary, and hold expiry.

### Step 5.25: Implement mobile customer payment handoff and booking management

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 2.13, 2.16 through 2.18, 4.15, 5.22, and 5.24
- **Files to Create/Modify:** `app/client/bookings/`, `src/features/payments/`, `src/features/bookings/manage/`, `src/features/reviews/`, `src/lib/payment-links.ts`, `tests/e2e/customer-payment.*`, `tests/e2e/customer-review.*`
- **Implementation Instructions:** Add provider order/approved native-or-redirect checkout, authenticated deep-link return, server-confirmed pending/success/failure, interrupted checkout recovery, booking details/actions, refund/payment history, and eligible post-session rating/review/report flow. Redirect state is never payment proof.
- **Definition of Done (DoD):** Sandbox flow passes on release iOS/Android; retries create no duplicate order/effect/review; forged/stale return links fail; pending/failure/refund states recover after app kill; only eligible completed sessions expose review; no provider secret is bundled.
- **Verification:** Run device e2e with sandbox provider, duplicate tap, app kill, wrong/stale deep link, offline return, webhook delay, failure, refund, and bundle secret scan.

### Step 5.26: Implement mobile customer workout presentation and exercise logging

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 4.6, 4.7, 5.20, and 5.22
- **Files to Create/Modify:** `app/client/workouts/`, `src/features/workouts/`, `src/features/exercise-logs/`, `tests/e2e/customer-workout.*`
- **Implementation Instructions:** Show only approved effective plans and safety notes, implement touch-friendly exercise logging, local retry-safe drafts, client-generated IDs, completion, sync/conflict feedback, and minimal offline storage.
- **Definition of Done (DoD):** Draft/unapproved plans never render; duplicate/offline sync deduplicates; logout purges drafts; conflicts preserve user work; dynamic type, keyboard, orientation, and both platforms pass.
- **Verification:** Run unit/device tests for approved/unapproved plan, offline draft/sync, duplicate submit, conflict, logout purge, and accessibility.

### Step 5.27: Implement mobile customer progress and safe media capture

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 4.8, 4.9, 5.19, 5.22, and 5.26
- **Files to Create/Modify:** `app/client/progress/`, `src/features/progress/`, `src/features/media/`, `src/features/permissions/photo-permission.ts`, `tests/e2e/customer-progress-media.*`
- **Implementation Instructions:** Render progress/goals with explicit units, add camera/photo-library education and denial recovery, signed upload with resumable status, quarantine/rejection/ready presentation, comparison authorization, and deletion.
- **Definition of Done (DoD):** Quarantined/rejected media never appears approved; denied permissions recover; interrupted upload resumes/restarts safely; foreign media cannot render; local media/cache purges on logout; iOS/Android pass.
- **Verification:** Run device tests for sparse progress, camera/library denial, upload interruption, rejection, readiness, unauthorized access, deletion, and logout purge.

### Step 5.28: Implement mobile trainer dashboard, availability, and bookings

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 2.5, 2.10, 2.18, 2.19, 5.20, and 5.22
- **Files to Create/Modify:** `app/trainer/dashboard/`, `app/trainer/availability/`, `app/trainer/bookings/`, `src/features/trainer/scheduling/`, `src/features/trainer/bookings/`, `tests/e2e/trainer-scheduling.*`
- **Implementation Instructions:** Build trainer dashboard, time-zone-aware availability templates/exceptions, booking list/detail/actions, session start/complete state, earnings summary link, offline reads, and optimistic-conflict recovery.
- **Definition of Done (DoD):** Scheduling/booking journeys work on iOS/Android; stale edits preserve work; time-zone and conflict behavior is clear; unauthorized actions fail; touch/accessibility/keyboard/orientation tests pass.
- **Verification:** Run unit/device tests for template/exception, time zone, stale version, cancel/reschedule/session state, offline read, and both platform accessibility.

### Step 5.29: Implement mobile trainer clients, notes, workout authoring, and assignment

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 4.3 through 4.6, 4.10, 5.4, 5.20, and 5.22
- **Files to Create/Modify:** `app/trainer/clients/`, `app/trainer/workouts/`, `src/features/trainer/clients/`, `src/features/trainer/workouts/`, `src/features/trainer/ai-review/`, `tests/e2e/trainer-training.*`
- **Implementation Instructions:** Add authorized client/goals/progress/notes views, mobile plan draft editor, conflict-safe save, publish/assignment, and AI-suggestion review/edit/import. Break long forms into resumable screens and never auto-assign AI output.
- **Definition of Done (DoD):** Expired relationships lose data access; private/shared notes are distinct; drafts survive safe interruption; stale conflicts preserve input; AI source requires explicit trainer publish/assignment; both platforms pass.
- **Verification:** Run device tests for relationship expiry, notes visibility, draft recovery, conflict, AI outage/suggestion edit, publish/assign, and accessibility.

### Step 5.30: Implement mobile realtime chat and reconnect

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 3.5, 3.14, 5.20, and 5.22
- **Files to Create/Modify:** `app/client/messages/`, `app/trainer/messages/`, `src/features/chat/`, `src/lib/websocket/`, `tests/e2e/chat-reconnect.*`
- **Implementation Instructions:** Implement REST hydration, authenticated WebSocket, client message IDs, pending/blocked/warned/report states, ordered catch-up, multi-device acknowledgement, and background/foreground reconnect without push yet.
- **Definition of Done (DoD):** Disconnect/background/retry loses or duplicates no message; unsafe pending/blocked content is represented honestly; wrong conversation never renders; logout closes/purges; iOS/Android pass.
- **Verification:** Run device tests with network switch, background termination, duplicate send/ACK, multi-device, block/warn/report, token refresh, and account switch.

### Step 5.31: Define mobile device and push-notification contracts

- **Target Repo:** `fp-contracts`
- **Depends On:** Steps 2.20 and 5.30
- **Files to Create/Modify:** `openapi/paths/devices.yaml`, `openapi/paths/notifications.yaml`, `openapi/paths/mobile-config.yaml`, `schemas/json/device-registration.json`, `schemas/json/push-notification.json`, `schemas/json/mobile-config.json`, `schemas/json/events/device-token-updated.json`, `asyncapi/events.yaml`
- **Implementation Instructions:** Define register/rotate/revoke device tokens, platform/app/environment, installation ID, notification preferences, minimal push payloads, authenticated deep-link targets, and delivery events. Define two distinct configuration reads: a rate-limited, unauthenticated, non-user-specific bootstrap operation for minimum/recommended versions, maintenance status, update URLs, and approved legal/support URLs; and an authenticated configuration operation for authorized role/account feature flags. Never put sensitive content in payloads/config or allow the public response to reveal rollout cohorts or internal flags.
- **Definition of Done (DoD):** Contracts validate; token values are write-only/redacted; device/account ownership/idempotency are explicit; pre-login bootstrap and authenticated configuration have separate paths/security requirements/schemas; both responses are signed or integrity-verifiable and cache-versioned, contain no secret, and expose only their intended fields; generated backend/mobile types compile; safe examples pass.
- **Verification:** Run contract lint/generation/example/privacy fixtures and consumer compilation.

### Step 5.32: Implement backend device registration and push delivery

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 2.20 and 5.31
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/notifications/src/devices/`, `modules/notifications/src/push/`, `libs/notification/src/push.service.ts`, `modules/notifications/test/push*.spec.ts`, `.env.example`
- **Implementation Instructions:** Store hashed/protected device-token records by user/installation/platform/environment, implement idempotent register/rotate/revoke, provider adapter, preference-aware minimal push jobs, invalid-token cleanup, retries/DLQ, and logout/account-disable revocation.
- **Definition of Done (DoD):** Users manage only their devices; repeated rotation/revocation is safe; raw tokens never appear in read APIs/logs/events; duplicate business events create one push intent; invalid tokens deactivate; provider failures retry then alert.
- **Verification:** Run migrations, authorization/idempotency/provider/duplicate/privacy/DLQ tests and scan telemetry for fixture tokens.

### Step 5.33: Implement mobile push registration and authenticated deep links

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 5.21, 5.25, 5.30, 5.31, and 5.32
- **Files to Create/Modify:** `src/features/notifications/`, `src/lib/deep-links.ts`, `src/lib/push-registration.ts`, `app.config.ts`, `tests/e2e/push-deep-links.*`
- **Implementation Instructions:** Add permission education, push-token registration/rotation/revocation, minimal payload handling, and authenticated universal/App Links to messages, bookings, sessions, workouts, and moderation-safe destinations. Re-fetch server state after every tap.
- **Definition of Done (DoD):** Push is non-authoritative; denied permission is usable/recoverable; wrong-account/stale/malformed links fail safely; logout unregisters/purges; token/payload logs are redacted; iOS/Android pass.
- **Verification:** Run physical-device tests for denied/allowed permission, token rotation, background/terminated tap, stale/wrong-user/malformed link, logout, and multi-account use.

### Step 5.34: Implement mobile managed-video join and native permission handling

- **Target Repo:** `fp-mobile`
- **Depends On:** Step 3.19 and 5.20
- **Files to Create/Modify:** `app/client/sessions/[id].tsx`, `app/trainer/sessions/[id].tsx`, `src/features/video/`, `src/features/permissions/`, `app.config.ts`, `tests/e2e/video-session.*`
- **Implementation Instructions:** Integrate provider SDK/config plugin, request camera/microphone at point of use, fetch short-lived token, handle waiting/early/late/denied/interrupted states, audio route/background/call interruption, and leave/rejoin. Recording remains off.
- **Definition of Done (DoD):** Authorized two-party join works on physical iOS/Android devices; denied/revoked permissions recover; token is not persisted/logged; interruptions do not leave camera/mic active; unauthorized/expired session fails.
- **Verification:** Run provider sandbox physical-device matrix for permissions, Bluetooth/audio route, call interruption, background, network switch, token expiry, leave/rejoin, and wrong participant.

### Step 5.35: Implement privacy data-export fulfillment

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.14, 1.20, 4.15, and 5.19
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/users/src/privacy/export/`, `apps/worker/src/privacy/`, `modules/users/test/data-export*.spec.ts`, `libs/storage/src/privacy-export.service.ts`
- **Implementation Instructions:** Add step-up-authorized export requests, idempotent worker orchestration across every domain, consistent snapshots, redacted machine-readable files, encrypted archive, short-lived signed download, expiry/deletion, per-domain status, retries, and audit. Exclude secrets and another user's data.
- **Definition of Done (DoD):** An authorized user receives one complete scoped export; duplicate jobs are harmless; failed domains remain resumable/visible; artifact expires/deletes; financial/audit history is represented safely; IDOR and telemetry privacy tests pass.
- **Verification:** Run migration, authorization, multi-domain completeness, retry, artifact encryption/expiry/deletion, and fixture-secret/PII telemetry tests.

### Step 5.36: Implement deletion, anonymization, legal-hold, media, and analytics propagation

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.14, 1.20, 5.18, 5.19, and 5.35
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/users/src/privacy/deletion/`, `apps/worker/src/privacy/`, `modules/users/test/data-deletion*.spec.ts`, `libs/events/src/generated/privacy-tombstone.ts`
- **Implementation Instructions:** Orchestrate account deletion/anonymization by domain, revoke sessions/devices, remove or anonymize profiles/chat/training/media per policy, preserve immutable financial/audit evidence using pseudonymous references, honor legal holds, emit versioned analytics/media tombstones, and track retries/completion.
- **Definition of Done (DoD):** Every data domain has tested handler/status; legal hold blocks only documented actions and informs user safely; retries cannot over-delete; media becomes inaccessible; retained financial/audit records no longer expose unnecessary identity; tombstones emit once.
- **Verification:** Run end-to-end deletion on seeded cross-domain account, legal-hold/retry/failure tests, access checks, media cleanup, ledger integrity, and tombstone assertions.

### Step 5.37: Implement mobile account recovery and session/device security

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 1.17 through 1.19, 5.21, 5.31, and 5.32
- **Files to Create/Modify:** `app/auth/forgot-password/`, `app/auth/verify/`, `app/client/settings/security/`, `app/trainer/settings/security/`, `src/features/auth/recovery/`, `src/features/security/devices/`, `tests/e2e/account-recovery.*`
- **Implementation Instructions:** Add privacy-safe password/OTP recovery through the selected identity provider, resend/rate/expiry states, session/device list, remote revoke, recent-auth challenge, and safe return/deep links. Prevent account enumeration and purge revoked local sessions.
- **Definition of Done (DoD):** Recovery and device revoke work on iOS/Android; invalid/expired/rate-limited codes are safe; enumeration is prevented; revoking current/other device behaves correctly; secrets/codes never persist or log.
- **Verification:** Run device tests for valid/invalid/expired/resend/rate-limit recovery, stale deep link, current/remote revoke, multi-device, and log/storage scan.

### Step 5.38: Implement mobile trainer onboarding and verification

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 1.21, 5.14 through 5.19, 5.21, and 5.22
- **Files to Create/Modify:** `app/trainer/onboarding/`, `app/trainer/verification/`, `src/features/trainer-onboarding/`, `src/features/verification/`, `tests/e2e/trainer-onboarding.*`
- **Implementation Instructions:** Build resumable trainer profile/specialization/language/application flow, consent, certificate/evidence signed upload, quarantine/processing state, submit, admin decision status/reason, correction, and appeal. Do not claim automatic KYC capability not implemented.
- **Definition of Done (DoD):** Onboarding survives interruption; duplicate submits are safe; unscanned evidence is never treated accepted; rejection/appeal/correction states are clear; private evidence does not enter logs/screenshots; iOS/Android pass.
- **Verification:** Run device tests for draft resume, denied media permission, upload interruption/rejection, duplicate submit, approval/rejection/appeal, account switch, and accessibility.

### Step 5.39: Implement mobile privacy, consent, notifications, export, and deletion settings

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 1.20, 2.20, 5.31 through 5.36
- **Files to Create/Modify:** `app/client/settings/privacy/`, `app/trainer/settings/privacy/`, `app/*/settings/notifications/`, `src/features/privacy/`, `src/features/notification-preferences/`, `tests/e2e/privacy-settings.*`
- **Implementation Instructions:** Show versioned consent/disclosure, granular optional notification/AI choices, mandatory transactional explanation, data-export request/status/secure download, deletion request/status/legal-hold messaging, account sign-out/purge, and support escalation. Require recent authentication for sensitive actions.
- **Definition of Done (DoD):** Consent/preference changes synchronize safely; withdrawal blocks future optional AI; export/download and deletion status work on iOS/Android; legal-hold messaging reveals no sensitive reason; logout/delete purges local caches/tokens.
- **Verification:** Run device tests for consent withdrawal, offline conflict, notification preference, export request/download/expiry, deletion/legal hold, recent-auth challenge, and local purge.

### Step 5.40: Integrate trainer-profile AI drafts through the backend

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.20, 1.21, 3.13, and 5.5
- **Files to Create/Modify:** `modules/trainers/src/ai-assistance/`, `modules/trainers/src/controllers/profile-assistance.controller.ts`, `modules/trainers/test/profile-assistance*.spec.ts`, `libs/ai-client/src/`
- **Implementation Instructions:** Authorize trainer, verify consent, minimize approved profile facts, call AI gateway, return/store a versioned draft suggestion, require trainer edit/accept through normal profile validation, and prohibit fabricated credential/performance claims. Never expose the gateway route/client-side.
- **Definition of Done (DoD):** Only owning trainer can request/use a draft; consent withdrawal blocks calls; provider failure changes no profile; accepting a draft revalidates fields and audits AI source/version; direct OpenAI dependency is absent.
- **Verification:** Run authorization/consent/fabrication/provider-failure/acceptance/contract tests and direct-SDK/key scans.

### Step 5.41: Integrate client-support and progress-insight AI through the backend

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 1.20, 3.13, 4.8, 5.6, and 5.7
- **Files to Create/Modify:** `modules/users/src/ai-support/`, `modules/training/src/ai-insights/`, `modules/users/src/controllers/ai-support.controller.ts`, `modules/training/src/controllers/progress-insights.controller.ts`, `modules/*/test/ai-*.spec.ts`
- **Implementation Instructions:** Add authorized purpose-limited orchestration, consent checks, minimal support policy/progress data, rate/idempotency/cache rules, structured safe response, human escalation, and audit metadata. AI cannot mutate booking/payment/training state or diagnose.
- **Definition of Done (DoD):** Clients access only their support/insights; trainer access follows relationship policy; consent/outage/budget fallback is safe; medical/payment-dispute cases escalate; gateway remains private; no raw response/prompt is logged.
- **Verification:** Run authorization/IDOR/consent/rate/outage/escalation/medical-boundary/contract tests and direct-AI/key scans.

### Step 5.42: Integrate session-note and review summaries through the backend

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 3.13, 4.10, 4.15, and 5.8
- **Files to Create/Modify:** `modules/training/src/ai-summaries/`, `modules/trainers/src/review-summaries/`, `modules/training/test/session-summary*.spec.ts`, `modules/trainers/test/review-summary*.spec.ts`
- **Implementation Instructions:** Authorize source visibility, verify consent/purpose, minimize text, call gateway, store only approved/cache-safe summary metadata where needed, preserve private/shared note boundary, recompute when source version changes, and label AI summaries with source coverage/limitations.
- **Definition of Done (DoD):** Private note content never reaches client summaries; unpublished/reported reviews do not enter public summary; stale source invalidates summary; provider failure is explicit; raw source/prompt/response is not persisted by default.
- **Verification:** Run visibility/privacy/source-version/moderation/outage/contract tests and inspect stored/telemetry data.

### Step 5.43: Implement mobile AI assistance, insight, support, and summary surfaces

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 5.39 through 5.42
- **Files to Create/Modify:** `app/trainer/profile/ai-draft/`, `app/client/support/`, `app/client/progress/insights/`, `app/client/summaries/`, `app/trainer/summaries/`, `src/features/ai/`, `tests/e2e/mobile-ai.*`
- **Implementation Instructions:** Add trainer profile-draft review/edit/accept, customer support escalation, progress insights, authorized session/review summaries, AI labels/disclaimers/source access, consent settings link, loading/refusal/outage/budget states, and report-feedback action. Call backend only.
- **Definition of Done (DoD):** No mobile code calls AI gateway/OpenAI; trainer must edit/accept profile draft; medical/critical cases show escalation; withdrawn consent disables optional features; private sources remain private; iOS/Android accessibility/offline/error tests pass.
- **Verification:** Run device e2e for consent on/off, draft edit/accept, support escalation, insight disclaimer, summary visibility, refusal/outage/budget, IDOR, and bundle/dependency/key scan.

### Step 5.44: Harden mobile accessibility, performance, privacy, and crash telemetry

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 5.20 through 5.43
- **Files to Create/Modify:** `src/components/`, `src/theme/`, `src/lib/telemetry/`, `app.config.ts`, `tests/accessibility/`, `tests/performance/`, `docs/mobile-privacy-inventory.md`
- **Implementation Instructions:** Audit VoiceOver/TalkBack, dynamic type/font scaling, contrast/reduced motion, keyboard/safe areas/orientation, startup/list/image performance, memory, redacted crash reporting, privacy manifests/data inventory, and screenshot/clipboard policy.
- **Definition of Done (DoD):** Critical flows meet agreed accessibility/performance budgets on baseline devices; crash/events contain no token/PII/chat/health/media; store privacy inventory matches actual SDK/data use.
- **Verification:** Run automated checks plus manual VoiceOver/TalkBack and performance profiling on representative physical devices; inspect captured telemetry.

### Step 5.45: Add mobile CI, signed internal builds, and device-level phase tests

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 5.20 through 5.44
- **Files to Create/Modify:** `.github/workflows/ci.yaml`, `.github/workflows/build.yaml`, `eas.json`, `scripts/verify-mobile-release.sh`, `tests/e2e/`, `docs/internal-distribution.md`, `CODEOWNERS`, `SECURITY.md`
- **Implementation Instructions:** Add frozen quality/tests, Expo diagnostics, bundle secret/dependency checks, reproducible iOS/Android internal builds, signing via approved secrets, simulator/emulator smoke, and documented physical-device matrix. Do not submit publicly yet.
- **Definition of Done (DoD):** CI passes; installable signed internal iOS/Android builds are produced; all critical customer/trainer/privacy/AI tests pass on supported matrix; artifacts contain no private secret; version/runtime/update configuration is coherent.
- **Verification:** Run CI, install release builds through internal channels, execute phase exit checklist on physical devices, and scan bundles/artifacts.

### Step 5.46: Prove AI, media, privacy, and mobile end-to-end boundaries

- **Target Repo:** `fp-docs`
- **Depends On:** Steps 5.1 through 5.45
- **Files to Create/Modify:** `product/mobile-release-flow.md`, `product/media-moderation-flow.md`, `product/privacy-fulfillment-flow.md`, `architecture/mobile-architecture.md`, `architecture/ai-evaluation-report.md`, `architecture/phase-5-evidence.md`
- **Implementation Instructions:** Record AI release/e2e consumer results, media quarantine/redaction/rejection/deletion evidence, export/deletion/legal-hold results, key-isolation scan, iOS/Android critical-flow/device results, limitations, and launch blockers. Link reproducible evidence without secrets.
- **Definition of Done (DoD):** The Phase 5 exit gate is evidenced on both platforms; every AI endpoint has an authorized consumer or is explicitly disabled; privacy fulfillment passes; failures/waivers have owner/expiry; public launch remains blocked until Phase 6.
- **Verification:** Independently review evidence against `plan.md` and rerun sampled AI/media/privacy/mobile checks.

## Phase 6: Production Readiness

**Phase outcome:** Provision secure AWS environments, package and reconcile workloads through Helm/ArgoCD, implement CI/CD and supply-chain controls, add full telemetry/SLOs/runbooks, validate backup/restore/security/load/cost behavior, establish analytics, and release the primary iOS/Android apps through controlled store tracks.

**Phase exit gate:** A production candidate is reproducibly promoted from staging; migrations, rollback, restore, provider failure, security, privacy, load, SLO, and cost controls are proven; TestFlight and Play release candidates pass physical-device and store-policy checks; and authorized owners approve a phased production launch.

### Step 6.1: Bootstrap AWS account, environment, and Terraform state decisions

- **Target Repo:** `fp-docs`
- **Depends On:** Phase 5 exit gate and infrastructure/security ownership
- **Files to Create/Modify:** `adr/0012-aws-account-and-region-strategy.md`, `adr/0013-terraform-state-and-locking.md`, `adr/0014-rto-rpo-and-backup.md`, `architecture/aws-architecture.md`, `architecture/environment-strategy.md`
- **Implementation Instructions:** Decide AWS accounts/environments, `ap-south-1` or replacement region, naming/tags, DNS, state bucket/locking, break-glass access, RTO/RPO, backup region, data residency, budgets, and owner contacts before provisioning.
- **Definition of Done (DoD):** Security/operations/product owners accept the ADRs; account/region/state/RTO/RPO values are explicit; no credential is stored; bootstrap and teardown responsibility is documented.
- **Verification:** Architecture review and a dry-run checklist confirm every Terraform variable/backend prerequisite has an owner/value source.

### Step 6.2: Bootstrap Terraform remote state and environment tooling

- **Target Repo:** `fp-infra`
- **Depends On:** Step 6.1
- **Files to Create/Modify:** `terraform/bootstrap/`, `terraform/versions.tf`, `terraform/modules/`, `terraform/environments/dev/`, `terraform/environments/staging/`, `terraform/environments/prod/`, `terraform/environments/*/backend.tf`, `terraform/environments/*/variables.tf`, `terraform/environments/*/outputs.tf`, `.terraform-version`, `.tflint.hcl`, `Makefile`, `docs/terraform-state-bootstrap.md`, `docs/terraform.md`
- **Implementation Instructions:** Create a separately reviewed one-time bootstrap configuration for encrypted/versioned state bucket, locking mechanism, least-privilege state roles, logging, and deletion protection; migrate bootstrap state according to ADR. Then pin Terraform/providers, configure environment backends without credentials, validation/tags, and fmt/validate/lint/security/plan commands. Prevent accidental prod apply locally.
- **Definition of Done (DoD):** Remote state/locking resources exist and concurrent lock behavior is proven; bootstrap recovery/ownership is documented; all environment roots initialize against the approved backend; checks pass; prod apply requires protected automation/approval.
- **Verification:** Apply bootstrap through approved credentials, test lock contention and state access denial, back up/recover bootstrap metadata, then run init/fmt/validate/tflint/IaC scan/no-change plan for each environment.

### Step 6.3: Provision the VPC and network foundations

- **Target Repo:** `fp-infra`
- **Depends On:** Step 6.2
- **Files to Create/Modify:** `terraform/modules/vpc/`, `terraform/environments/*/main.tf`, `terraform/environments/*/outputs.tf`, `docs/networking.md`
- **Implementation Instructions:** Create multi-AZ VPC, public/private/database subnets, route tables, NAT/egress design, VPC endpoints where cost/security appropriate, flow logs, DNS, and restrictive security-group foundations. Databases/caches have no public route.
- **Definition of Done (DoD):** Terraform checks/plan pass; subnet/AZ/route/egress model matches ADR; flow logs are encrypted/retained; public/private reachability assertions pass in dev.
- **Verification:** Apply only to approved dev, inspect routes/endpoints/flow logs, and run automated reachability tests proving DB/cache subnets are private.

### Step 6.4: Provision KMS and the Secrets Manager hierarchy

- **Target Repo:** `fp-infra`
- **Depends On:** Step 6.2
- **Files to Create/Modify:** `terraform/modules/kms/`, `terraform/modules/secrets/`, `terraform/environments/*/main.tf`, `docs/secrets-inventory.md`, `docs/runbooks/secret-rotation.md`
- **Implementation Instructions:** Create environment/domain KMS keys and empty secret containers for database, Redis, OpenAI, payment, video, JWT/signing, notifications, storage, and mobile build integrations. Define ownership, recovery, rotation, deletion protection, and base access without putting secret values into Terraform/Git; workload grants are attached in Step 6.6.
- **Definition of Done (DoD):** Keys/containers provision before encrypted dependencies; only designated administrators can populate them; rotations/break-glass are auditable; secret values are absent from state/plan/log/output.
- **Verification:** Run Terraform/KMS policy checks, positive/negative administrative access tests, state/plan secret scan, and one non-production rotation exercise.

### Step 6.5: Provision EKS and managed node foundations

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.3 and 6.4
- **Files to Create/Modify:** `terraform/modules/eks/`, `terraform/environments/*/main.tf`, `terraform/environments/*/outputs.tf`, `docs/eks.md`
- **Implementation Instructions:** Create a private/controlled EKS endpoint, managed node groups across AZs, control-plane logs, envelope encryption using the KMS key created in Step 6.4, versioned addons, OIDC/Pod Identity foundation, autoscaling limits, labels/taints, and approved admin access. Pin Kubernetes versions and upgrade policy.
- **Definition of Done (DoD):** Dev cluster provisions only after its KMS key exists; nodes become ready; unauthorized principals fail; audit/control logs exist; envelope encryption and addon/version checks pass; teardown behavior is documented.
- **Verification:** Run Terraform checks/apply in dev, prove the KMS dependency/order in the plan and state, run `kubectl` cluster/node/addon/access checks, and complete policy/security scans.

### Step 6.6: Provision ECR and workload IAM identities

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.4 and 6.5
- **Files to Create/Modify:** `terraform/modules/ecr/`, `terraform/modules/iam/`, `terraform/environments/*/main.tf`, `docs/workload-identity.md`
- **Implementation Instructions:** Create seven encrypted/scanned immutable image repositories and least-privilege CI/workload roles using GitHub OIDC and EKS workload identity. Grant each role only required KMS/secret/network-resource actions; separate migration/runtime rights; only AI gateway can read the OpenAI secret.
- **Definition of Done (DoD):** Repositories/roles provision; trust is repo/branch/environment constrained; workloads cannot assume another role/read another secret; image mutation/retention/scanning settings pass policy tests.
- **Verification:** Run Terraform/policy checks and positive/negative role, secret, KMS, and ECR tests with temporary dev workloads.

### Step 6.7: Provision RDS PostgreSQL and database operational controls

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.3, 6.4, and 6.6
- **Files to Create/Modify:** `terraform/modules/rds/`, `terraform/environments/*/main.tf`, `monitoring/alerts/database.yaml`, `docs/runbooks/database.md`
- **Implementation Instructions:** Create KMS-encrypted private RDS PostgreSQL, parameter group, Multi-AZ per policy, backups/PITR, maintenance windows, prod deletion protection, performance monitoring, and separate master/migration/runtime credentials populated through approved secret workflow.
- **Definition of Done (DoD):** Dev instance provisions privately; only approved workload/migration roles connect; backups/metrics/log exports exist; prod plan enables HA/protection/retention; no password appears in state/output/log.
- **Verification:** Run Terraform/security checks, connectivity allow/deny, credential-boundary, backup snapshot, and metric/log tests.

### Step 6.8: Provision ElastiCache Redis and cache/Node-queue controls

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.3, 6.4, and 6.6
- **Files to Create/Modify:** `terraform/modules/redis/`, `terraform/environments/*/main.tf`, `monitoring/alerts/redis.yaml`, `docs/runbooks/redis.md`
- **Implementation Instructions:** Create private KMS-encrypted Redis with TLS/auth, Multi-AZ/replication per environment, parameter/maintenance/backup policy where supported, least-privilege connectivity, capacity/eviction alerts, and documented key prefixes/data classes for cache, Socket.IO, and Node-owned BullMQ.
- **Definition of Done (DoD):** Only approved workloads connect over TLS; unauthorized subnet/pod fails; failover/reconnect is tested in dev; prod plan meets HA/retention policy; Redis is not used as the Python media transport.
- **Verification:** Run Terraform/security/connectivity tests, TLS smoke, metric inspection, and controlled dev failover/reconnect.

### Step 6.9: Provision S3, CloudFront media origin, SQS, and dead-letter queues

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.3, 6.4, and 6.6
- **Files to Create/Modify:** `terraform/modules/s3/`, `terraform/modules/cloudfront/`, `terraform/modules/sqs/`, `terraform/environments/*/main.tf`, `monitoring/alerts/media-queue.yaml`, `docs/storage.md`, `docs/runbooks/media-queue.md`
- **Implementation Instructions:** Create KMS-encrypted block-public-access quarantine/published/log/artifact storage, lifecycle/legal-hold controls, private CloudFront origin/signing foundation, and versioned media SQS queues with DLQs, visibility/redrive/retention policy, least-privilege producer/consumer roles, alarms, and KEDA-compatible metrics.
- **Definition of Done (DoD):** No object is public; media worker cannot bypass prefixes; web/mobile use authorized signed delivery only; SQS retries/redrives poison jobs to DLQ; only backend produces and media worker consumes; policies/tests pass.
- **Verification:** Run public/IAM/security scans, signed URL expiry, lifecycle inspection, send/consume/retry/redrive tests, unauthorized queue access, and alarm checks.

### Step 6.10: Provision DNS, certificates, CloudFront edge foundations, and WAF

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.3 and 6.9 plus approved domains
- **Files to Create/Modify:** `terraform/modules/route53/`, `terraform/modules/acm/`, `terraform/modules/waf/`, `terraform/modules/cloudfront/`, `terraform/environments/*/main.tf`, `edge/.well-known/apple-app-site-association`, `edge/.well-known/assetlinks.json`, `docs/edge-routing.md`
- **Implementation Instructions:** Configure hosted zones, certificate validation, signed-media CloudFront behavior, TLS/security-header policy, WAF managed/custom rules, body/rate limits, origin-protection/logging foundations, and correctly typed/non-redirected iOS Universal Link and Android App Link association files populated from approved app/team/signing identifiers. Define the public web/API/WebSocket route and origin contract, but do not create an ALB in Terraform: the AWS Load Balancer Controller installed in Step 6.14 is the sole ALB lifecycle owner, and Kubernetes Ingress resources synchronized in Step 6.17 request it. Keep AI/media/worker/cron internal.
- **Definition of Done (DoD):** DNS zones, certificates, media edge behavior, WAF policies, logs, association files, and the later ALB/origin contract validate; signed media and association-file delivery work; no Terraform ALB resource exists; internal services have no public edge route.
- **Verification:** Run Terraform checks, certificate/DNS validation, signed-media expiry and TLS/security-header probes, WAF test requests, association-file validation, and a policy assertion that Terraform does not create an ALB.

### Step 6.11: Create the generic Helm application chart

- **Target Repo:** `fp-infra`
- **Depends On:** Step 6.5
- **Files to Create/Modify:** `helm/charts/app-service/Chart.yaml`, `helm/charts/app-service/values.yaml`, `helm/charts/app-service/values.schema.json`, `helm/charts/app-service/templates/deployment.yaml`, `service.yaml`, `ingress.yaml`, `hpa.yaml`, `pdb.yaml`, `serviceaccount.yaml`, `networkpolicy.yaml`, `configmap.yaml`, `externalsecret.yaml`, `_helpers.tpl`, `helm/tests/`
- **Implementation Instructions:** Build a schema-validated reusable chart supporting public/private/no Service, probes, resources, security contexts, service account, config, secret references, rolling strategy, PDB, HPA, ingress, annotations, topology spread, and NetworkPolicy. Do not render an Ingress/Service for workers unless configured.
- **Definition of Done (DoD):** Helm lint/template/schema/kubeconform/policy tests pass for API, WebSocket, worker, and web fixtures; workloads run non-root/read-only where compatible; unsafe defaults fail policy.
- **Verification:** Render all fixtures and run Helm lint, schema, kubeconform, and policy tests against supported Kubernetes versions.

### Step 6.12: Create database migration and scheduled-job Helm charts

- **Target Repo:** `fp-infra`
- **Depends On:** Step 6.11
- **Files to Create/Modify:** `helm/charts/migration-job/`, `helm/charts/scheduled-job/`, `helm/tests/migration/`, `helm/tests/scheduled/`
- **Implementation Instructions:** Add pre-deploy migration Job with dedicated identity/secret/resource/timeouts/retry policy and a generic CronJob chart for true scheduled tasks. Distinguish long-running backend-cron scheduler from discrete CronJobs through an ADR.
- **Definition of Done (DoD):** Charts validate; migration failure blocks rollout visibly; jobs cannot use runtime DB credentials; concurrency/history/deadline behavior is explicit; rollback/forward-only migration policy is documented.
- **Verification:** Render/policy-test charts and run a dev namespace migration success/failure/retry simulation.

### Step 6.13: Add environment values for all seven runtime images

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.11 and 6.12
- **Files to Create/Modify:** `helm/values/dev/backend-api.yaml`, `backend-worker.yaml`, `backend-websocket.yaml`, `backend-cron.yaml`, `ai-gateway.yaml`, `media-worker.yaml`, `web.yaml`, corresponding `staging/` and `prod/` files
- **Implementation Instructions:** Configure image digest placeholders, ports, commands, public/private exposure, probes, resource baselines, replicas, topology, service accounts, secret references, configs, rollout/PDB/autoscaling policy per workload/environment. OpenAI secret is referenced only by AI gateway.
- **Definition of Done (DoD):** All 21 value files render/validate; public exposure matrix matches `plan.md`; secrets are references only; worker/cron/media/AI have no public ingress; resources/probes/security contexts are present.
- **Verification:** Render every environment/workload combination and run schema/kubeconform/policy/secret-name assertions.

### Step 6.14: Install ArgoCD and required cluster add-ons

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.5, 6.9, and 6.10
- **Files to Create/Modify:** `helm/platform/argocd/`, `helm/platform/external-secrets/`, `helm/platform/aws-load-balancer-controller/`, `helm/platform/external-dns/`, `helm/platform/cert-manager/`, `helm/platform/policy-engine/`, `argocd/bootstrap/`, `docs/argocd-bootstrap.md`, `docs/platform-addons.md`
- **Implementation Instructions:** Bootstrap a pinned ArgoCD installation with restricted admin/SSO/RBAC/repository credentials and recovery path, then install pinned External Secrets Operator, AWS Load Balancer Controller, ExternalDNS, cert-manager where needed, and the policy engine through least-privilege workload identities. Declare the controller as the sole owner of ALB creation/update/deletion from approved Ingress resources and ExternalDNS as the owner of corresponding Route53 records; Terraform owns zones/certificates/edge policy but no ALB. Define CRD ordering/upgrades/rollback; do not depend on app-of-apps before ArgoCD exists.
- **Definition of Done (DoD):** ArgoCD and addons are healthy in dev; unauthorized Argo/repository/cluster/DNS/ALB actions fail; secret sync exposes intended fields only; controller ownership is unambiguous; a fixture Ingress creates and removes one tagged ALB and DNS record; certificate/ingress work; policies reject unsafe manifests; bootstrap recovery and upgrades are documented.
- **Verification:** Run chart/template/security checks, bootstrap dev, test Argo RBAC/recovery, positive/negative policy tests, certificate/ingress smoke, and controlled secret refresh.

### Step 6.15: Implement default-deny network and controlled egress policies

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.13 and 6.14
- **Files to Create/Modify:** `helm/network-policies/default-deny.yaml`, `helm/network-policies/dns.yaml`, `helm/network-policies/workloads/`, `docs/network-policy-matrix.md`, `helm/tests/network/`
- **Implementation Instructions:** Deny ingress/egress by default; allow only documented workload-to-service/database/Redis/DNS/provider paths. Implement controlled external egress through supported CNI/egress gateway/proxy/firewall, especially OpenAI from AI gateway only.
- **Definition of Done (DoD):** Web/mobile cannot reach AI directly; non-gateway pods cannot use OpenAI egress; DB/Redis accept only approved workloads; public routes still function; policy tests and live dev probes match the matrix.
- **Verification:** Run manifest policy tests and positive/negative network probes from each workload identity in dev.

### Step 6.16: Implement autoscaling, disruption, and scheduling controls

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.11 through 6.15
- **Files to Create/Modify:** `helm/platform/keda/` or `helm/platform/prometheus-adapter/`, `helm/values/*/*.yaml`, `monitoring/scaling/`, `docs/runbooks/scaling.md`
- **Implementation Instructions:** Configure HPA for CPU/resource signals, KEDA/custom metrics for BullMQ and SQS queue depth/oldest-message plus WebSocket connection signals, safe min/max, cooldown/stabilization, PDB, topology spread, anti-affinity, and node limits. Use the media worker's SQS workload identity; CronJobs are not scaled as Deployments.
- **Definition of Done (DoD):** Dev load causes intended scale up/down without dropping critical work; Node workers respond to BullMQ and media workers to SQS age/depth; PDB/topology survive a node drain; max limits prevent runaway cost.
- **Verification:** Run synthetic load/queue tests, observe scaling, drain a dev node, and confirm recovery/cost caps.

### Step 6.17: Create the ArgoCD app-of-apps structure

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.11 through 6.16
- **Files to Create/Modify:** `argocd/app-of-apps.yaml`, `argocd/projects/`, `argocd/applications/backend.yaml`, `web.yaml`, `ai-gateway.yaml`, `media-worker.yaml`, `monitoring.yaml`, `ingress.yaml`, `platform-addons.yaml`, `argocd/environments/`, `docs/gitops.md`
- **Implementation Instructions:** Define environment projects/destinations/source restrictions, sync waves for CRDs/secrets/migrations/workloads, automated dev sync, controlled staging/prod promotion, drift/self-heal policy, notifications, and rollback procedures. Public Ingress objects request ALBs from the controller installed in Step 6.14; approved annotations drive ExternalDNS records and connect the stable edge/origin names defined in Step 6.10. No application manifest or Terraform module creates a competing ALB.
- **Definition of Done (DoD):** Dev app-of-apps syncs from Git; order is correct; public web/API/WebSocket routes resolve through controller-owned ALBs while internal runtimes remain private; unauthorized repo/namespace is rejected; drift is detected; failed migration blocks workloads; staging/prod require intended approvals.
- **Verification:** Bootstrap dev, test normal sync, introduce/revert safe drift, simulate failed migration, and inspect health/history/notifications.

### Step 6.18: Add Terraform CI and protected apply workflows

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.2 through 6.10
- **Files to Create/Modify:** `.github/workflows/terraform-plan.yaml`, `.github/workflows/terraform-apply.yaml`, `.github/actions/terraform-setup/`, `CODEOWNERS`, `CONTRIBUTING.md`
- **Implementation Instructions:** Use GitHub OIDC, pinned actions, fmt/validate/tflint/security/plan, plan artifact integrity, environment approvals, concurrency locks, protected apply, drift schedule, and no fork secret exposure. Applies consume reviewed plan where tooling permits.
- **Definition of Done (DoD):** Pull requests receive safe plans; prod apply cannot run from unprotected branch/fork; OIDC scope is least privilege; concurrent apply is prevented; secrets/state are not logged/artifacted.
- **Verification:** Test PR plan, denied untrusted apply, approved dev apply, concurrent-run protection, and log/artifact secret scan.

### Step 6.19: Add Helm, ArgoCD, and infrastructure-config CI

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.11 through 6.17
- **Files to Create/Modify:** `.github/workflows/helm-gitops.yaml`, `.github/workflows/policy.yaml`, `scripts/validate-all-manifests.sh`, `scripts/diff-environment.sh`
- **Implementation Instructions:** Validate every chart/value combination, kubeconform supported versions, policy/security checks, ArgoCD manifests, image digest rules, secret references, and environment diffs. Require owners for prod value changes.
- **Definition of Done (DoD):** Invalid/public/privileged/unpinned/plain-secret manifests fail; every environment renders; prod diffs are reviewable; CI stays deterministic without cluster credentials.
- **Verification:** Run full validation, intentionally introduce each prohibited pattern before reverting, and inspect diff output.

### Step 6.20: Audit and enforce the application CI standard

- **Target Repo:** `fp-docs`
- **Depends On:** Existing CI in all application repositories and Step 6.1
- **Files to Create/Modify:** `architecture/application-ci-standard.md`, `architecture/supply-chain-evidence.md`, `product/repository-protection-checklist.md`
- **Implementation Instructions:** Audit the existing `fp-docs`, `fp-contracts`, `fp-infra`, backend, AI, media, web, and mobile workflows against frozen install, lint/type/schema, tests, coverage, migration, secret/SAST/dependency/license, SBOM, image scan, signature/provenance, trusted publication, and branch protection. Record evidence/remediation; do not edit other repositories here. Analytics/load-test CI is audited in Steps 6.29-6.30 when those repos exist.
- **Definition of Done (DoD):** Every in-scope existing repository has an evidence-backed pass or owned blocking remediation; failures cannot be skipped; no untrusted PR can publish; image/version/digest and protection requirements are consistent; later-repo audit requirements are explicit.
- **Verification:** Review actual workflow runs/settings/artifacts in every repository, test representative deliberate failures, and sign off the checklist.

### Step 6.21: Implement ECR publication and GitOps image promotion

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.6, 6.17, and 6.20
- **Files to Create/Modify:** `.github/workflows/publish-image.yaml` or reusable workflow, `.github/workflows/promote.yaml`, `scripts/update-image-digest.sh`, `docs/image-promotion.md`
- **Implementation Instructions:** On trusted release, build once, scan/sign/push by digest, then open or commit a controlled `fp-infra` digest update. Promote the same digest dev -> staging -> prod; never rebuild per environment.
- **Definition of Done (DoD):** ECR artifact is immutable/signed/scanned/SBOM-linked; GitOps change identifies source commit; same digest moves between environments; failed scan/signature blocks promotion; rollback selects prior digest.
- **Verification:** Publish a dev candidate, verify signature/SBOM/digest, promote to staging, and roll back safely.

### Step 6.22: Implement safe database migration deployment gates

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 6.12, 6.17, and 6.21
- **Files to Create/Modify:** `.github/workflows/migration-check.yaml`, `scripts/check-migration-compatibility.sh`, `docs/database-migrations.md`, migration test fixtures
- **Implementation Instructions:** Test migrations from production-like prior schema, require expand/contract compatibility, backup/check preconditions, prevent destructive changes during rollback window, and integrate migration Job status into ArgoCD rollout.
- **Definition of Done (DoD):** Backward-compatible sample migration deploys with old/new app overlap; destructive/incompatible migration fails CI; failed job stops rollout and leaves documented recovery path.
- **Verification:** Run prior-version migration tests, old/new compatibility smoke, intentional failure, and dev rollback/forward-recovery drill.

### Step 6.23: Deploy the OpenTelemetry collector and validate propagation

- **Target Repo:** `fp-infra`
- **Depends On:** Step 6.20 and the telemetry hooks established in each runtime's foundation step
- **Files to Create/Modify:** `helm/platform/opentelemetry-collector/`, `argocd/applications/opentelemetry.yaml`, `monitoring/opentelemetry/`, `docs/telemetry.md`, `helm/tests/opentelemetry/`
- **Implementation Instructions:** Configure collector receivers/processors/exporters, buffering, retry, sampling, redaction, attribute/cardinality filters, workload identity, resources, and ArgoCD deployment. Validate W3C trace/context propagation already implemented across HTTP, WebSocket, queue, provider, and database boundaries; record application-specific gaps for separate target-repo steps.
- **Definition of Done (DoD):** One marketplace/chat/AI/media trace spans relevant services; queue causation links work; collector restart is tolerated within bounds; redaction/cardinality/policy tests pass; overhead is measured; no application-repo path is modified in this step.
- **Verification:** Run Helm/policy tests, deploy to dev, exercise trace flows, simulate collector outage, load-smoke overhead, and scan telemetry for fixture PII/secrets.

### Step 6.24: Deploy Prometheus, Grafana, Loki, Tempo, CloudWatch, and Sentry integrations

- **Target Repo:** `fp-infra`
- **Depends On:** Step 6.23
- **Files to Create/Modify:** `monitoring/prometheus/`, `monitoring/grafana/`, `monitoring/loki/`, `monitoring/tempo/`, `monitoring/cloudwatch/`, `monitoring/sentry/`, `argocd/applications/monitoring.yaml`, `docs/observability.md`
- **Implementation Instructions:** Pin/configure telemetry backends or approved managed equivalents, encrypted storage, retention, tenant/access controls, backups where needed, scrape/discovery, ingestion limits, and redacted Sentry release/environment mapping.
- **Definition of Done (DoD):** Dev/staging telemetry is queryable by authorized users; retention/access/encryption match policy; ingestion overload is bounded; Sentry has source-map security and no sensitive payload capture.
- **Verification:** Deploy through ArgoCD, query sample signals, test RBAC/retention/limits, and inspect captured error/trace/log data.

### Step 6.25: Define SLOs, dashboards, alerts, and ownership

- **Target Repo:** `fp-infra`
- **Depends On:** Step 6.24
- **Files to Create/Modify:** `monitoring/grafana/dashboards/`, `monitoring/alerts/`, `monitoring/slos/`, `docs/slo-catalog.md`, `docs/alert-ownership.md`
- **Implementation Instructions:** Define availability/latency/error budget plus queue age, webhook lag/failure, ledger imbalance, reconciliation mismatch, booking conflict, WebSocket delivery, AI cost/schema/error, media quarantine age, video-token failure, and mobile release/crash indicators. Alerts require severity, owner, runbook, dedupe, and actionable thresholds.
- **Definition of Done (DoD):** Dashboards cover critical journeys and dependencies; alert rules validate; every page has owner/runbook; test alerts arrive and resolve; noisy/nonactionable signals are tuned.
- **Verification:** Run rule tests, inject representative failures, verify routing/runbook links/resolution, and perform an on-call review.

### Step 6.26: Write deployment, rollback, incident, scaling, and provider runbooks

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.17 through 6.25
- **Files to Create/Modify:** `docs/runbooks/deployment.md`, `rollback.md`, `incident-response.md`, `scaling.md`, `database.md`, `redis.md`, `payments.md`, `video.md`, `notifications.md`, `openai-key-rotation.md`, `ai-outage.md`, `media-backlog.md`, `mobile-release-incident.md`
- **Implementation Instructions:** Write symptom/impact, prerequisites, diagnosis, safe mitigation, escalation, rollback/recovery, verification, communications, evidence preservation, and post-incident steps. Include exact safe commands with environment guards.
- **Definition of Done (DoD):** Each critical alert links to a tested runbook; commands cannot default to prod/destructive behavior; owners/escalations are current; game-day participants can execute without tribal knowledge.
- **Verification:** Conduct tabletop plus selected dev/staging drills and update gaps discovered.

### Step 6.27: Implement backup, restore, disaster-recovery, and deletion drills

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.6 through 6.9 and RTO/RPO ADR
- **Files to Create/Modify:** `terraform/modules/backup/`, `scripts/restore-test.sh`, `docs/runbooks/disaster-recovery.md`, `docs/backup-restore-evidence.md`, `monitoring/alerts/backups.yaml`
- **Implementation Instructions:** Automate RDS snapshot/PITR checks, S3 version/lifecycle recovery where applicable, secret/config recovery, restore into isolated environment, integrity/ledger checks, and backup failure alerts. Include privacy deletion propagation and legal-hold exceptions.
- **Definition of Done (DoD):** A staging-like restore completes within accepted RTO and data point meets RPO; application smoke/ledger integrity pass; backup access is restricted; deletion/legal-hold behavior is documented/tested.
- **Verification:** Perform timed restore drill from approved backups, run integrity/e2e checks, and retain redacted evidence.

### Step 6.28: Harden platform and complete security verification

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.3 through 6.27
- **Files to Create/Modify:** `security/policies/`, `security/threat-models/`, `security/test-plans/`, `docs/security-review.md`, `docs/penetration-test-remediation.md`
- **Implementation Instructions:** Complete threat models for auth/IDOR, booking/payment/ledger, chat/moderation, AI, upload/media, video, mobile, CI/CD, Kubernetes/AWS. Enforce pod/container/IAM/network/admission controls, run DAST and authorized penetration testing, and remediate by severity.
- **Definition of Done (DoD):** No unaccepted critical/high finding remains; admin MFA/least privilege/default deny/key isolation/secret scan/SBOM/signature controls are proven; accepted risks have owner/expiry/compensating controls.
- **Verification:** Run policy/security/DAST tests, review penetration report/remediation retest, and execute access/key-isolation matrix.

### Step 6.29: Initialize governed analytics models and dashboards

- **Target Repo:** `fp-analytics`
- **Depends On:** Stable Phase 2 through 5 events and privacy taxonomy
- **Files to Create/Modify:** `README.md`, `docker-compose.yml`, `dbt/dbt_project.yml`, `dbt/models/staging/`, `dbt/models/marts/`, `dbt/tests/`, `dbt/seeds/`, `metabase/dashboards/`, `.github/workflows/ci.yaml`, `docs/data-governance.md`
- **Implementation Instructions:** Build privacy-minimized staging/marts for acquisition, discovery, booking funnel, sessions, revenue/commission/refund/payout, retention, moderation outcomes, workout engagement, and operations. Exclude raw chat/health/media/AI content and define metric ownership/freshness.
- **Definition of Done (DoD):** dbt build/tests/documentation pass on synthetic data; money reconciles to ledger aggregates; user deletion/anonymization propagates; dashboards enforce role access; metric definitions are reviewed.
- **Verification:** Run dbt seed/build/test/docs, reconciliation fixtures, deletion propagation test, and dashboard access review.

### Step 6.30: Initialize k6 load and resilience test repository

- **Target Repo:** `fp-load-tests`
- **Depends On:** Stable staging environment and SLOs
- **Files to Create/Modify:** `README.md`, `Dockerfile`, `Makefile`, `k6/config/`, `k6/lib/`, `k6/scenarios/search.js`, `booking.js`, `payment-webhook.js`, `chat.js`, `ai-moderation.js`, `media.js`, `.github/workflows/load-test.yaml`
- **Implementation Instructions:** Create safe synthetic test accounts/data, workload profiles, thresholds tied to SLOs, cleanup, unique idempotency keys, WebSocket and webhook bursts, concurrency races, AI/media backlog, and no real payment/PII. Gate destructive/high-load runs to isolated staging.
- **Definition of Done (DoD):** Smoke/load/stress/soak profiles run reproducibly; thresholds fail CI appropriately; data cleans up; no production target is accepted by default; results preserve safe diagnostic context.
- **Verification:** Run smoke then approved staging load/soak, inspect SLO/scale/queue/database behavior, and verify cleanup.

### Step 6.31: Implement AWS and OpenAI cost controls

- **Target Repo:** `fp-infra`
- **Depends On:** Steps 6.3 through 6.30
- **Files to Create/Modify:** `terraform/modules/budgets/`, `terraform/modules/monitoring/`, `monitoring/alerts/cost.yaml`, `docs/cost-model.md`, `docs/runbooks/cost-anomaly.md`, environment scaling/retention values
- **Implementation Instructions:** Add AWS budgets/anomaly alerts, required cost tags, EKS scaling caps, dev/staging schedules where safe, log/trace/S3 lifecycle limits, CloudFront cache policy, RDS/Redis sizing review, and AI feature budget alerts/fallback. Document unit economics per critical flow.
- **Definition of Done (DoD):** Budget/anomaly notifications work; untagged resources fail policy where practical; max scaling/retention caps exist; AI noncritical cutoff is proven; cost estimate and owners are reviewed.
- **Verification:** Trigger test budget alerts, inspect tags/limits/lifecycles, simulate AI threshold, and compare staging load cost to model.

### Step 6.32: Prepare iOS signing, TestFlight, privacy, and App Store release

- **Target Repo:** `fp-mobile`
- **Depends On:** Step 5.45 and production API/staging readiness
- **Files to Create/Modify:** `app.config.ts`, `eas.json`, `docs/ios-release.md`, `docs/ios-privacy-inventory.md`, `scripts/verify-ios-release.sh`, `.github/workflows/ios-release.yaml`, store metadata assets/configuration references
- **Implementation Instructions:** Configure production bundle ID, signing/provisioning through approved secret management, entitlements, associated domains, push, permission strings, privacy manifest/data declarations, age/category/content/legal URLs, screenshots/metadata, TestFlight groups, build/version policy, and phased release/rollback.
- **Definition of Done (DoD):** Signed release installs; TestFlight critical-flow/device/accessibility/privacy tests pass; permission/privacy declarations match actual SDK behavior; no private key/secret is committed/bundled; store submission checklist is complete.
- **Verification:** Run release verification, bundle/entitlement/privacy/secret scan, distribute to TestFlight, and execute approved physical-device matrix.

### Step 6.33: Prepare Android signing, Play tracks, privacy, and release

- **Target Repo:** `fp-mobile`
- **Depends On:** Step 5.45 and production API/staging readiness
- **Files to Create/Modify:** `app.config.ts`, `eas.json`, `docs/android-release.md`, `docs/android-data-safety.md`, `scripts/verify-android-release.sh`, `.github/workflows/android-release.yaml`, store metadata assets/configuration references
- **Implementation Instructions:** Configure application ID, Play App Signing/upload key via approved secrets, intent filters/App Links, push, permissions, target/supported SDK policy, Data safety/age/content/legal URLs, screenshots/metadata, internal/closed tracks, version policy, staged rollout/rollback.
- **Definition of Done (DoD):** Signed AAB installs through Play internal track; critical-flow/device/accessibility/privacy tests pass; Data safety matches SDK/data use; no key/secret is committed/bundled; store checklist is complete.
- **Verification:** Run release verification, AAB manifest/permission/dependency/secret scan, distribute internally, and execute approved physical-device matrix.

### Step 6.34: Implement public mobile bootstrap and authenticated configuration policy

- **Target Repo:** `fp-backend`
- **Depends On:** Steps 5.31 and 6.20
- **Files to Create/Modify:** `prisma/schema.prisma`, `prisma/migrations/`, `modules/admin/src/mobile-config/`, `modules/users/src/controllers/mobile-bootstrap.controller.ts`, `modules/users/src/controllers/mobile-config.controller.ts`, `modules/admin/test/mobile-config*.spec.ts`
- **Implementation Instructions:** Implement the two Step 5.31 operations from one audited environment/platform policy source. The rate-limited public bootstrap endpoint works before login and returns only minimum/recommended version, maintenance, store-update, legal/support, cache/version, and integrity metadata. The authenticated endpoint may additionally resolve authorized role/account rollout flags. Only authorized admins edit; emergency changes require reason and expiry; neither response exposes secrets or internal rollout definitions.
- **Definition of Done (DoD):** A fresh install can evaluate forced/optional update and maintenance before authentication; authenticated iOS/Android clients receive only eligible flags; public and authenticated schemas/security/cache keys cannot be confused; stale/invalid admin updates conflict; responses are integrity-verifiable; no secret, account data, cohort definition, or internal flag leaks; audit, rate-limit, authorization, and contract tests pass.
- **Verification:** Run migration, unauthenticated bootstrap, public-response privacy/rate-limit, authenticated authorization, optimistic concurrency, cache/version/integrity, platform/version boundary, cohort/expiry, and contract tests.

### Step 6.35: Validate mobile production integrations and update policy

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 6.10, 6.21, and 6.32 through 6.34
- **Files to Create/Modify:** `tests/release/`, `docs/mobile-production-integration.md`, `scripts/mobile-release-smoke.sh`, `eas.json` update-channel configuration, `src/features/app-config/`
- **Implementation Instructions:** Test pre-login public bootstrap, authenticated configuration, Universal/App Links, auth/session, push, payment redirect, managed video, signed media, certificate/TLS, crash mapping, minimum/recommended version and maintenance/feature policy, plus OTA/native runtime compatibility on store-distributed candidates.
- **Definition of Done (DoD):** Fresh installs can enforce minimum version or maintenance before login without exposing account-specific flags; authenticated iOS/Android candidates pass every external integration; stale/wrong-account links fail; push is minimal; version/maintenance/config states render safely; OTA cannot cross incompatible runtime; forced/optional update and rollback are proven.
- **Verification:** Execute pre-login and post-login release smoke on TestFlight/Play internal builds over Wi-Fi/cellular/slow network and verify backend/provider dashboards/telemetry.

### Step 6.36: Run full staging operational and business acceptance

- **Target Repo:** `fp-docs`
- **Depends On:** Steps 6.1 through 6.35
- **Files to Create/Modify:** `product/staging-acceptance.md`, `architecture/staging-evidence.md`, `architecture/launch-risk-register.md`, `architecture/provider-readiness.md`
- **Implementation Instructions:** Execute all critical web/mobile/backend/admin flows, provider sandbox/production-like checks, migration/rollback/restore, load/SLO, AI/media safety, authorization/security, reconciliation/payout, alert/runbook, privacy deletion/export, and iOS/Android release tests. Record objective evidence and remaining risks.
- **Definition of Done (DoD):** Every required test has result/artifact/owner; no unaccepted critical/high issue or financial/security/privacy invariant failure remains; waivers have owner/expiry; operational/product/legal/security owners sign staging acceptance.
- **Verification:** Independent review samples evidence and reruns high-risk tests, including booking race, webhook replay, ledger balance, key isolation, media quarantine, and device critical flows.

### Step 6.37: Execute controlled production infrastructure and backend launch

- **Target Repo:** `fp-infra`
- **Depends On:** Step 6.36 and explicit production authorization
- **Files to Create/Modify:** Production Terraform plan/apply artifacts, `helm/values/prod/*.yaml`, ArgoCD production application revisions, `docs/production-launch-record.md`
- **Implementation Instructions:** Apply reviewed production plan, verify dependencies/secrets/backups/alerts, deploy migrations and immutable digests through ArgoCD, run smoke/reconciliation/security checks, observe canary/progressive rollout, and keep rollback/on-call active. Do not publish mobile apps yet.
- **Definition of Done (DoD):** Infrastructure/workloads are healthy and private/public boundaries correct; smoke/SLO/financial/telemetry/backup checks pass; no secret/PII leak; launch record contains approvals/digests/plans/results/rollback point.
- **Verification:** Run production-safe probes and synthetic transactions with cleanup, inspect dashboards/alerts/ArgoCD/ECR signatures, and obtain go/no-go confirmation.

### Step 6.38: Release iOS and Android through phased store rollout

- **Target Repo:** `fp-mobile`
- **Depends On:** Steps 6.32 through 6.37 and explicit store-release authorization
- **Files to Create/Modify:** Store release records, `docs/mobile-release-record.md`, `docs/mobile-rollback.md`, release tags/changelog
- **Implementation Instructions:** Submit approved immutable candidates, complete review responses, release to a small cohort, monitor crashes/ANRs/SLOs/payments/chat/video/push and support feedback, expand in stages only at gates, and pause/rollback/force-update per policy if thresholds fail.
- **Definition of Done (DoD):** Approved versions are available to intended iOS/Android cohorts; monitoring and support ownership are active; each expansion gate passes; version/build/digest/config and store evidence are recorded; rollback path remains viable.
- **Verification:** Install from public/phased store channels on representative devices, run production-safe critical-flow smoke, confirm telemetry/provider effects, and review cohort health before each expansion.

### Step 6.39: Complete post-launch verification and project handoff

- **Target Repo:** `fp-docs`
- **Depends On:** Steps 6.37 and 6.38
- **Files to Create/Modify:** `architecture/production-as-built.md`, `product/post-launch-checklist.md`, `architecture/operational-handoff.md`, `architecture/known-limitations.md`, `architecture/phase-6-evidence.md`, ADR status updates
- **Implementation Instructions:** Document actual production topology/config versions, mobile versions, provider choices, SLO baseline, costs, risks, runbook/on-call ownership, data retention, support/escalation, first restore/security/reconciliation schedule, and deferred roadmap. Reconcile documents with reality.
- **Definition of Done (DoD):** As-built docs match deployed state; owners accept handoff; scheduled operational checks exist; all temporary launch access/data is removed; phase evidence is complete; project is ready for normal iterative delivery.
- **Verification:** Conduct architecture/operations/security/product handoff review, compare GitOps/Terraform/store state to docs, and close or assign every launch action.

## Execution Mode reminder

The planning stage ends after these two documents are accepted. For a request such as `Execute Step 5.23`, implement and verify **only Step 5.23**, report the exact commands/results, and wait for confirmation. Do not automatically proceed to Step 5.24.
