# fp-backend

GymBro's modular-monolith backend. The product is mobile-first for iOS and Android; API mutations are designed for unreliable networks through explicit idempotency keys, bounded token lifetimes, and safe retry behavior.

## Processes

| Process     | Local port | Responsibility                                            |
| ----------- | ---------: | --------------------------------------------------------- |
| `api`       |       3000 | Versioned REST API, identity, users, trainer verification |
| `worker`    |       3001 | Durable background consumers and outbox publishing        |
| `websocket` |       3002 | Realtime transport boundary                               |
| `cron`      |       3003 | Scheduled coordination jobs                               |

Each process exposes `/healthz`, `/readyz`, and `/metrics`. Readiness requires PostgreSQL and Redis; liveness does not.

## Prerequisites

- Node.js `24.18.x`
- pnpm `11.15.1`
- Docker with the `fp-infra` local dependencies running

Do not use Node 25 for this repository. Do not add an AI provider SDK or key: all AI provider access belongs exclusively to `fp-ai-gateway`.

## Local setup

```bash
cp .env.example .env
pnpm install --frozen-lockfile
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev:api
```

Run all four compiled processes with `pnpm build` followed by `pnpm start:<process>`. The foundation checks are `pnpm run ci` and the database-backed suites are `pnpm test:integration` and `pnpm test:e2e`.

The contracts dependency is a checked-in local package artifact under `vendor/`. Rebuild and replace that artifact only after `fp-contracts` passes its complete test/package gate.

## Security invariants

- Cognito owns production credentials; `fake` identity is local/test only and production startup rejects it.
- Access tokens are short-lived. Opaque refresh tokens rotate once; replay revokes their family.
- Authorization is default-deny, separate from authentication, and admin decisions require recent MFA.
- Logs redact request bodies, authorization/cookie headers, passwords, OTPs, and tokens.
- Core records use UUID primary keys and lifecycle timestamps. Mutable deletion is soft deletion.
- Audit and verification decisions are append-only at the database layer.
- No money field may use floating point; future monetary amounts are integer paise.

See `CONTRIBUTING.md` for the required checks, `SECURITY.md` for reporting and
secret-handling rules, and `docs/phase-1-verification.md` for the recorded Phase
1 exit-gate evidence.

The implemented marketplace vertical slice includes weekly trainer hours,
3–6-day recurring three-week packages, atomic multi-slot checkout, upfront
sandbox capture, balanced ledger posting, trainer-client activation, private
chat, and mutual per-session rescheduling. See
[`docs/recurring-three-week-packages.md`](docs/recurring-three-week-packages.md)
for its rules and API sequence.
