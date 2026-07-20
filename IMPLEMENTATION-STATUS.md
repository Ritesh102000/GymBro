# GymBro implementation status

Updated: 2026-07-20

The mobile-first Phase 1–5 baseline is implemented across the `fp-*` repositories. AI text moderation remains intentionally deferred per product direction; deterministic off-platform contact blocking remains active in backend chat.

## Completed marketplace vertical slice

- Live verified-trainer catalog on web, iOS, and Android.
- Trainer-owned weekly availability by weekday, local hour, and IANA time zone.
- One-hour slot generation with optimistic versioning and preservation of held/booked inventory.
- Exactly three-week packages with 3–6 distinct selected days per week and the same time repeated each week.
- Atomic 9–18-slot holds, ten-minute expiry, actor-scoped idempotency, and integer-paise server totals.
- Full upfront sandbox payment, signed/deduplicated webhook capture, balanced append-only ledger entries, and booking confirmation.
- Verified capture creates an active trainer-client relationship, training sessions, notifications, and private conversation.
- Customer/trainer package schedules, paid-client list, persisted chat, and mutual per-session timing proposals.
- MFA-gated admin trainer-review list and decisions.
- Persistent fake-provider demo identities for local web and native testing.

## Verified locally

- Contracts: OpenAPI, AsyncAPI, JSON Schema validation and generated-type check.
- Backend: lint, strict TypeScript, 18 unit tests, 12 integration tests, 7 end-to-end foundation tests, and all four production builds.
- Web: lint, strict TypeScript, tests, production build, SSR/API cookie smoke tests for all three roles.
- Mobile: strict TypeScript, Expo Doctor 20/20, and Expo web export covering 23 routes.
- Live commerce: 9 confirmed sessions across three equal week buckets; idempotent package replay; full upfront capture; client/chat activation; trainer-accepted slot swap; admin OTP access; maximum ledger imbalance of 0 paise.

## Local accounts

Password: `GymBroDemo#2026`

- `demo.customer@example.invalid`
- `aisha.trainer@example.invalid`
- `demo.admin@example.invalid` (local OTP `123456`)

These identities, OTP values, and sandbox payment controls are for non-production use only.
