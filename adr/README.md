# Architecture Decision Record Register

ADRs capture durable choices that affect more than one module or repository. The architecture constitution remains the highest project authority after security, privacy, financial-integrity, and safety requirements.

## Status vocabulary

- **Proposed:** under review; dependent implementation is blocked.
- **Accepted:** approved and binding for new implementation.
- **Superseded:** replaced by a newer ADR; retained for history.
- **Deprecated:** still observable but must not be used for new work.
- **Rejected:** evaluated and not selected.

An accepted ADR includes context, decision, consequences, test implications, owner, decision date, and review trigger. Amendments that materially change a decision require a superseding ADR rather than silent rewriting.

## Accepted decisions

| ADR | Decision | Status | Owner | Decision date |
|---|---|---|---|---|
| [0001](0001-use-modular-monolith.md) | Use a modular monolith for the business backend | Accepted | Platform Architecture | 2026-07-20 |
| [0002](0002-isolate-openai-gateway.md) | Isolate all OpenAI access in `fp-ai-gateway` | Accepted | AI Platform and Security | 2026-07-20 |
| [0003](0003-use-postgresql.md) | Use PostgreSQL as the transactional system of record | Accepted | Backend and Data Platform | 2026-07-20 |
| [0004](0004-use-redis-bullmq.md) | Use Redis/BullMQ only for Node-owned ephemeral work | Accepted | Backend Platform | 2026-07-20 |
| [0005](0005-select-identity-provider.md) | Use Amazon Cognito User Pools behind a backend-owned identity boundary | Accepted | Identity and Security | 2026-07-20 |
| [0006](0006-use-sqs-for-cross-language-media-jobs.md) | Use SQS with a DLQ for autonomous cross-language media work | Accepted | Media and Cloud Platform | 2026-07-20 |
| [0007](0007-moderation-delivery-and-fallback-policy.md) | Hold messages until the declared moderation policy allows delivery | Accepted | Trust and Safety | 2026-07-20 |
| [0008](0008-media-ai-privacy-and-consent.md) | Permit image AI only for consented, attested, pixel-redacted derivatives | Accepted | Privacy, AI Safety, and Media | 2026-07-20 |

## Open decision register

The dates below are planning targets and never override the listed execution gate. If a target date passes, the owner must re-date the item and record why; dependent implementation remains blocked.

| Candidate ADR | Decision needed | Accountable owner | Target review date | Hard execution gate |
|---|---|---|---|---|
| 0009 | Payment/order/refund/payout provider and marketplace fund-flow legality | Payments Engineering with Finance/Legal | 2026-08-14 | Before Step 2.12 |
| 0010 | Contract-trainer extra platform share, tax, rounding, and effective-dated policy | Product Monetization with Finance | 2026-08-14 | Before Step 2.15 |
| 0011 | Managed video provider, data handling, mobile SDKs, and no-recording default | Mobile/Realtime with Privacy | 2026-09-04 | Before Step 3.19 |
| 0012 | AWS account, environment, region, and data-residency strategy | Cloud Platform with Security | 2026-10-09 | Before Step 6.2 |
| 0013 | Terraform state, locking, break-glass, and recovery | Cloud Platform | 2026-10-09 | Before Step 6.2 |
| 0014 | RTO, RPO, backup region, and disaster-recovery scope | Operations with Product | 2026-10-09 | Before Step 6.2 |
| Unnumbered | Notification vendors for email/SMS/WhatsApp and production push ownership | Communications Platform | 2026-09-18 | Before production provider delivery |
| Unnumbered | Trainer KYC/background provider and manual fallback | Trust Operations with Legal | 2026-08-07 | Before verification automation |
| Unnumbered | Sensitive-data and AI retention matrix, including provider storage | Privacy and AI Safety | 2026-07-31 | Before sensitive production data or nonessential AI |
| Unnumbered | Minors, health-questionnaire, emergency, and escalation policy | Product Safety with Legal/Clinical adviser | 2026-07-31 | Before Step 1.20 collects affected data |
| Unnumbered | Supported iOS/Android versions and store/update policy | Mobile Engineering/Product | 2026-09-18 | Before mobile beta |

## ADR workflow

1. Copy the structure of an accepted ADR and assign the next number.
2. Describe the problem, constraints, viable alternatives, and evidence.
3. Name one accountable owner and all required approvers.
4. Define contract, migration, security/privacy, observability, and test consequences.
5. Obtain approval before the dependent implementation gate.
6. Update this register and every affected architecture/product document.
