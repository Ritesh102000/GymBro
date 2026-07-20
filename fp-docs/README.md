# GymBro Architecture and Product Documentation

This repository is the source of truth for GymBro product flows, architecture, security/privacy boundaries, and Architecture Decision Records (ADRs). GymBro is planned as a mobile-first fitness trainer marketplace: iOS and Android are the primary customer and trainer products, while web is primarily an administrator/operations surface and responsive fallback.

> Status: Phases 1–5 now have a local development implementation across the `fp-*` repositories;
> see the [Phase 2–5 verification guide](program/phase-2-to-5-verification.md). Phase 6 production
> infrastructure, provider approval, release evidence, and compliance certification are not complete.

## Start here

- [Architecture overview](architecture/overview.md)
- [Service boundaries](architecture/service-boundaries.md)
- [Data model](architecture/data-model.md)
- [Event model](architecture/event-model.md)
- [AI architecture](architecture/ai-architecture.md)
- [Security architecture](architecture/security.md)
- [Privacy architecture](architecture/privacy.md)
- [Customer journeys](product/user-flows.md)
- [Trainer journeys](product/trainer-flows.md)
- [Administrator journeys](product/admin-flows.md)
- [ADR register](adr/README.md)
- [Architecture constitution](program/plan.md)
- [Step-by-step implementation guide](program/step-by-step-implementation-guide.md)
- [Phase 2–5 implementation verification](program/phase-2-to-5-verification.md)

## Binding precedence

When documents disagree, apply this precedence:

1. Security, privacy, financial-integrity, and safety rules in [the architecture constitution](program/plan.md).
2. Published contracts in the future `fp-contracts` repository.
3. Accepted ADRs in this repository.
4. The active step in [the implementation guide](program/step-by-step-implementation-guide.md).
5. Repository-local implementation detail.

## Non-negotiable summary

- `OPENAI_API_KEY` may exist only in the `fp-ai-gateway` runtime. Mobile, web, backend, media, analytics, and CI clients never call OpenAI directly.
- Money is integer paise with an explicit currency code; floating-point money is prohibited.
- Every primary key is a UUID. Every core table has `created_at`, `updated_at`, and nullable `deleted_at`; immutable history keeps `deleted_at` null.
- PII is minimized and redacted before AI processing. Raw prompts and responses are not logged by default.
- Booking and payment mutations require stable idempotency keys; financial and audit history is append-only.
- Customer/trainer APIs assume mobile retries, app suspension, multiple devices, non-cookie authentication, and intermittent networks.
- AWS Secrets Manager plus External Secrets Operator is the production secret path. Kubernetes network access is deny-by-default.

## Repository use

- Keep architecture documents descriptive of accepted intent and current state. Mark future capabilities as requirements, not completed features.
- Use ADRs for durable decisions with meaningful alternatives or cross-repository consequences.
- Update affected diagrams, flows, privacy/security notes, tests, and rollout implications in the same decision change.
- Never commit credentials, access tokens, production data, raw health data, chat content, government identifiers, or provider secrets.
- Prefer relative links and run Markdown link/lint checks before review.

## Ownership

The Platform Architecture owner maintains structure and cross-repository consistency. Product, Mobile, Backend, Security/Privacy, Payments, AI Safety, Data, and Operations owners approve decisions in their domains. The current owner and due gate for unresolved decisions are recorded in the [ADR register](adr/README.md).
