# Phase 1 Verification Record

**Date:** 2026-07-20
**Scope:** GymBro Phase 1, Steps 1.1-1.22
**Result:** Passed

## Exit gate

The local dependency stack starts healthy, the database migrates and seeds, all
four NestJS entry points build and run, the foundation identity/profile/trainer
flow completes, authorization denial is enforced, and the contract, lint, type,
test, dependency, image, and smoke gates pass.

## Evidence summary

| Gate                | Result                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------- |
| Documentation       | 22 Markdown files linted with 0 errors; all local links resolve                         |
| Contracts           | 3 OpenAPI documents, 2 AsyncAPI documents, and 16 JSON Schemas validate                 |
| Contract generation | Deterministic generation and generated-diff check pass                                  |
| Contract package    | Tarball installs and typechecks in a disposable consumer                                |
| Local dependencies  | PostgreSQL, Redis, MinIO, Mailpit, and LocalStack are healthy                           |
| Local durability    | PostgreSQL and Redis persistence survives normal stop/start                             |
| Media queue         | Main queue redrives to the DLQ after 3 receives; test messages purged                   |
| Database            | Migration-from-zero, client generation, transaction rollback, and migration status pass |
| Seed                | Roles, permissions, and foundation records seed idempotently twice                      |
| Migration drift     | `No difference detected.` against an isolated shadow database                           |
| Unit tests          | 4 files, 9 tests passed                                                                 |
| Integration tests   | 4 files, 12 tests passed; explicit Testcontainers PostgreSQL test also passed           |
| Foundation E2E      | 1 file, 7 tests passed                                                                  |
| Unit coverage       | 60% statements, 60% branches, 59.09% functions, 62.02% lines                            |
| Backend build       | API, worker, WebSocket, and cron builds pass                                            |
| Runtime smoke       | All 4 images healthy, ready, expose metrics, and run as UID 1000                        |
| Runtime hardening   | npm, Corepack, pnpm, and Yarn tooling absent from runtime images                        |
| Image scan          | 0 HIGH/CRITICAL findings in each of the 4 runtime images                                |
| Dependency audit    | No known production dependency vulnerabilities                                          |
| AI boundary         | No OpenAI key or direct provider client usage in `fp-backend`                           |
| Secret scan         | No high-confidence committed secret pattern detected                                    |

## Foundation E2E flow

`test/e2e/foundation.e2e-spec.ts` proves:

1. Registration and login return mobile-consumable session data.
2. Refresh rotation works and concurrent replay revokes the token family.
3. A user can read and update only their own profile.
4. A user can submit a trainer application.
5. A recently MFA-authenticated administrator can approve the application.
6. Approval atomically grants the trainer role and badge.
7. Anonymous and unauthorized cross-account requests are denied.

## Failure-path evidence

- An intentionally invalid contract schema failed validation and passed after
  the change was reverted.
- Startup rejects invalid production identity/OTP configuration without printing
  configuration values.
- With Redis unavailable, liveness remained HTTP 200 while readiness returned
  HTTP 503; readiness recovered after Redis restarted.
- The local infrastructure reset command refused to run without explicit
  destructive confirmation.
- Refresh replay, wrong-owner access, default-deny routes, invalid trainer state
  transitions, idempotency hash conflicts, inbox duplicates, and transaction
  rollback are covered by tests.

## Reproduction commands

Run from the appropriate sibling repository with Node.js 24.18.0 and pnpm
11.15.1 available:

```bash
cd ../fp-contracts
pnpm install --frozen-lockfile
pnpm test
pnpm bundle
pnpm docs:build
pnpm test:package
pnpm scan:secrets

cd ../fp-infra
make up
make validate
make lint-shell
make shellcheck
make status

cd ../fp-backend
pnpm install --frozen-lockfile
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm run ci
pnpm format:check
docker compose build
./scripts/docker-smoke.sh
docker compose down --remove-orphans
```

Run the Docker image workflow locally or in CI to reproduce all four Trivy
scans. Production publishing is intentionally outside Phase 1.
