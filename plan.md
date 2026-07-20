# Fitness Platform Architecture Constitution

- **Product:** GymBro Fitness Trainer Marketplace
- **Technical prefix:** `fp-`
- **Document role:** Binding architecture and delivery constraints
- **Status:** Greenfield implementation baseline
**Companion runbook:** [`step-by-step-implementation-guide.md`](./step-by-step-implementation-guide.md)

## 1. Purpose and authority

This document is the architectural constitution for the Fitness Platform. It converts the supplied 56-point architecture into rules that apply to every repository, pull request, deployment, migration, prompt, and test.

When instructions conflict, use this order of precedence:

1. Security, privacy, financial-integrity, and safety rules in this document.
2. Published contracts in `fp-contracts`.
3. Accepted Architecture Decision Records (ADRs) in `fp-docs`.
4. The current step in `step-by-step-implementation-guide.md`.
5. Repository-local implementation details.

An implementation step is not complete merely because code was generated. Its Definition of Done (DoD), tests, contracts, security checks, and verification commands must all pass.

## 2. Scope

The platform supports three primary roles:

- **Client/customer:** discover trainers, book and pay for sessions, communicate in-platform, join sessions, receive workouts, and track progress.
- **Trainer:** maintain a verified profile and availability, manage clients and bookings, conduct sessions, assign workouts, and receive payouts.
- **Administrator/support:** verify trainers, investigate moderation and disputes, support bookings and payments, configure commissions, and review immutable audit history.

The platform includes web and mobile clients, a modular business backend, realtime chat, managed video integration, payment and payout accounting, AI-assisted moderation and training workflows, media processing, analytics, and AWS infrastructure.

### 2.1 Product-channel priority

- **iOS and Android are the primary customer and trainer product surfaces.** Product flows, APIs, authentication, notifications, chat, video, media capture, accessibility, performance, and release criteria are designed mobile-first.
- `fp-mobile` must provide feature-complete customer/trainer critical journeys before public launch.
- Those journeys include authentication/recovery, trainer onboarding/verification, consent/privacy/export/deletion, discovery/booking/payment, chat/push/video, training/progress/media, settings, and supported AI assistance.
- `fp-web` is primarily the administrator/operations surface and a responsive customer/trainer fallback. It remains useful for early vertical-slice validation, but it must not become the only implementation of a core customer/trainer capability.
- Backend contracts cannot assume browser cookies, continuous connectivity, foreground execution, desktop screen size, or one device per account.

## 3. Core architectural principles

### 3.1 Multi-repository at durable boundaries

- Use ten `fp-*` repositories divided by product/runtime responsibility.
- Do not create a repository for every small business module.
- Treat `GymBro/` as the local umbrella workspace; each `fp-*` directory is an independent repository.
- Move the maintained copies of this plan and its implementation guide into `fp-docs/program/` when `fp-docs` is initialized. The copies at workspace root remain bootstrap references.
- Repositories communicate through versioned HTTP/WebSocket contracts, event schemas, and published generated types—not copied internal code.

### 3.2 Modular monolith before microservices

- `fp-backend` is one NestJS codebase with explicit domain modules and four runtime entry points: API, worker, WebSocket, and cron/scheduler.
- Module boundaries own their data access and expose application services/events rather than importing another module's repositories directly.
- Extract a module only when measured scaling, ownership, availability, or release-cadence needs justify the operational cost.

### 3.3 Contract-first development

- `fp-contracts` is the source of truth for OpenAPI, AsyncAPI, JSON Schema, error envelopes, pagination, idempotency headers, and generated client types.
- Contract validation and compatibility checks run before consumer repositories update.
- Frontend, mobile, backend integration clients, AI gateway clients, and test fixtures consume generated or validated contracts.

### 3.4 Docker-first and Kubernetes-ready

- Every server-side deployable has a multi-stage Docker image, non-root runtime, `.dockerignore`, health/readiness behavior, structured logs, graceful shutdown, and a minimal runtime filesystem.
- Local development uses Docker Compose for shared dependencies and optional service profiles.
- Production deployment targets AWS EKS through Helm and ArgoCD.
- Mobile is containerized only for reproducible CI/build tooling and is not deployed to Kubernetes.

### 3.5 AWS-managed foundations

- Default AWS region is `ap-south-1`; confirm it in an ADR before infrastructure is created.
- Use EKS, RDS PostgreSQL, ElastiCache Redis, SQS with dead-letter queues for cross-language jobs, S3, CloudFront, ECR, Route53, ACM, ALB, WAF, KMS, Secrets Manager, and CloudWatch.
- Terraform owns AWS foundations, hosted zones, certificates, and edge policies; the in-cluster AWS Load Balancer Controller is the sole lifecycle owner of Kubernetes-requested ALBs, with ExternalDNS reconciling their approved Route53 records. Do not define competing Terraform ALB resources.
- Prefer a managed video provider for the first release. Do not build a custom SFU.
- Use Terraform for infrastructure, Helm for workload packaging, and ArgoCD for GitOps reconciliation.

### 3.6 Secure and private by design

- Public exposure is explicit and minimal.
- Secrets never enter source control, container images, client bundles, logs, traces, or analytics events.
- Data collection, AI monitoring, and retention are purpose-limited, consent-aware, and auditable.
- Sensitive enforcement remains reviewable by a human and supports appeal.

### 3.7 Reliability through state machines and idempotency

- Booking, slot, payment, refund, payout, trainer verification, moderation, and workout approval lifecycles use explicit state machines.
- Database transactions protect synchronous invariants.
- Transactional outbox/inbox records protect database-to-queue consistency.
- Consumers are idempotent and use bounded retries, exponential backoff, and dead-letter handling.

### 3.8 Observability is a feature

- Every runtime emits correlated structured logs, traces, metrics, and health signals from its first deployable version.
- Operational signals must not contain raw health information, credentials, payment data, chat content, or other unnecessary PII.
- SLOs, alerts, dashboards, and runbooks are required before production launch.

### 3.9 Mobile-first product engineering

- Design APIs for unreliable networks, request retries, app suspension, token-refresh races, pagination, bandwidth constraints, and older supported devices.
- Use idempotent mutations and resumable state so interrupted checkout, upload, chat-send, and workout-log flows recover safely.
- Store credentials only in platform secure storage backed by iOS Keychain and Android Keystore through an approved Expo-compatible library, never plain asynchronous storage.
- Push notifications are hints, not authoritative state. Opening the app always re-fetches authorized server state.
- Deep links, universal links, Android App Links, camera/photo permissions, notification permissions, and video/microphone permissions require safe denial and recovery paths.
- Minimum-version, maintenance, store-update, and legal/support bootstrap data must be available before login through a rate-limited, non-user-specific endpoint. Authenticated role/account feature configuration is a separate operation and must never leak through the public bootstrap response.
- Define supported iOS/Android versions, physical-device coverage, app-store privacy disclosures, and release/update policy before beta.

## 4. High-level system context

```text
Mobile users (primary) / Web users (admin and fallback)
        |
Route53 -> CloudFront + WAF
        |
     AWS ALB
        |
        +--> fp-web
        +--> fp-backend-api
        +--> fp-backend-websocket
                    |
                    +--> fp-backend-worker / fp-backend-cron
                    +--> fp-ai-gateway --> OpenAI API
                    +--> fp-media-worker
                    +--> managed video provider
                    |
                    +--> RDS PostgreSQL
                    +--> ElastiCache Redis
                    +--> SQS / dead-letter queues
                    +--> S3 / CloudFront media

Delivery: GitHub Actions -> ECR / fp-infra -> ArgoCD -> EKS
Telemetry: OpenTelemetry -> Prometheus/Grafana/Loki/Tempo/CloudWatch/Sentry
```

## 5. Repository map

| Repository | Purpose and ownership | Main artifacts | Deployment target |
|---|---|---|---|
| `fp-docs` | Product flows, architecture, ADRs, security/privacy policy, runbooks, prompt/evaluation documentation | Markdown, diagrams, ADRs | None |
| `fp-contracts` | Cross-repository API, event, and entity contracts | OpenAPI, AsyncAPI, JSON Schema, generated TypeScript package | Package registry/release artifacts; no Kubernetes workload |
| `fp-infra` | Local dependencies, AWS IaC, Kubernetes packaging, GitOps, environment config, monitoring | Docker Compose, Terraform, Helm, ArgoCD, policies, dashboards | AWS account and EKS control plane |
| `fp-backend` | Business system of record implemented as a modular NestJS monolith | API, worker, WebSocket, cron images; Prisma migrations | EKS: API/worker/WebSocket Deployment; scheduler as Deployment or CronJobs per task |
| `fp-ai-gateway` | The only OpenAI integration boundary; moderation and assistance with redaction, budgets, schemas, and audit | FastAPI image, versioned prompt builders, eval fixtures | Internal EKS Deployment/Service |
| `fp-media-worker` | Quarantined upload processing, validation, resizing, thumbnails, OCR, PII/QR detection, malware scanning | Python worker image | Internal EKS Deployment; SQS-triggered |
| `fp-web` | Administrator/operations application plus responsive customer/trainer fallback and early vertical-slice client | Next.js image and static assets | EKS plus CloudFront/ALB |
| `fp-mobile` | Primary customer/trainer product for iOS and Android | Expo/React Native source, signed iOS/Android builds, update metadata, CI image | Apple App Store, Google Play, and approved Expo/EAS channels; not EKS |
| `fp-analytics` | Governed analytical models and business dashboards | dbt models/tests, Metabase assets, event definitions | Managed warehouse/analytics runtime; optional EKS components |
| `fp-load-tests` | Repeatable performance and resilience validation | Dockerized k6 scenarios and thresholds | CI and isolated staging test runners |

## 6. Runtime and network exposure map

| Runtime | Default port | Workload type | Exposure | Allowed dependencies |
|---|---:|---|---|---|
| `fp-web` | 3000 | Deployment/Service | Public through CloudFront/ALB | Public backend API/WebSocket only |
| `fp-backend-api` | 4000 | Deployment/Service | Public through ALB | PostgreSQL, Redis, S3, payment/video/notification providers, AI gateway |
| `fp-backend-websocket` | 4001 | Deployment/Service | Public through ALB | PostgreSQL where required, Redis adapter, backend services |
| `fp-backend-worker` | internal health port | Deployment/Service for health only | Private | PostgreSQL, Redis, S3, providers, AI gateway |
| `fp-backend-cron` | internal health port | Deployment or CronJob | Private | PostgreSQL, Redis, providers |
| `fp-ai-gateway` | 5000 | Deployment/ClusterIP Service | Private | Redis if enabled, OpenAI egress |
| `fp-media-worker` | internal health port | Deployment/Service for health only | Private | Queue, S3 quarantine/published buckets, AI gateway only when policy allows |

Network policy must deny by default. Kubernetes NetworkPolicy alone may not safely restrict external traffic by domain; use a CNI feature, egress gateway/proxy, or firewall rule for controlled OpenAI/provider egress.

## 7. Strict non-negotiable rules

### 7.1 OpenAI isolation

- `OPENAI_API_KEY` exists **only** in `fp-ai-gateway` runtime secrets.
- Web, mobile, `fp-backend`, `fp-media-worker`, CI preview bundles, and analytics never contain or receive that key.
- Web and mobile call `fp-backend`; `fp-backend` calls the internal AI gateway; only the gateway calls OpenAI.
- A repository-wide secret scan must fail CI if an OpenAI key pattern or any live secret is detected.

### 7.2 Money and financial integrity

- Store money as integer paise with an explicit three-letter currency code; never use floating point.
- `INR` is the initial currency. `INR 700.00` is stored as `70000` paise.
- Validate bounds before arithmetic and use integer-safe application types.
- Booking and payment mutations require idempotency keys.
- Payment webhooks require provider-signature verification and event-level deduplication.
- Ledger, payment-event, audit, and reconciliation records are append-only. Corrections use compensating entries, never update/delete history.
- The ledger is balanced and independently reconcilable with the payment provider and bank/payout reports.

### 7.3 Entity identity and lifecycle fields

- Every primary key is a UUID generated with an approved strategy.
- Every core table includes `created_at`, `updated_at`, and nullable `deleted_at` as timezone-aware lifecycle fields.
- Mutable core records use `deleted_at` for soft deletion; physical deletion is prohibited unless an approved retention workflow explicitly requires it.
- Immutable financial/audit/event records retain complete history and are never soft-deleted; their `deleted_at` field remains null and corrections use append-only compensating records.
- Database and application timestamps are stored in UTC. User/trainer IANA time zones are stored separately and used only for presentation and schedule calculation.

### 7.4 PII and AI

- Redact unnecessary PII before any AI processing, including names where not required, phone numbers, email, postal addresses, UPI IDs, government identifiers, payment data, and exact location.
- Run deterministic/rule-based detection before deciding whether an AI call is necessary.
- Do not log raw AI prompts/responses by default. Metadata logs contain request ID, prompt version, model configuration ID, latency, token usage, cost estimate, outcome, and redaction counts.
- AI monitoring requires explicit, versioned consent and clear disclosure.

### 7.5 Idempotency, concurrency, and events

- All booking and payment mutation endpoints accept an idempotency key scoped to actor, operation, and resource.
- Slot holds and booking confirmation use a database transaction plus row/advisory locking and uniqueness constraints to prevent double booking.
- Events use a versioned envelope with event ID, event type/version, aggregate ID/version, correlation/causation IDs, occurred time, producer, and payload.
- Publishing uses a transactional outbox; consuming uses an inbox/deduplication record when side effects matter.
- Event delivery is at-least-once; no implementation may assume exactly-once delivery.

### 7.6 Contracts, configuration, and secrets

- APIs use `/api/v1`; AI gateway APIs use `/v1`.
- Breaking contract changes require a new compatible version and migration plan.
- Runtime configuration is environment-driven and validated at startup.
- `.env.example` files contain names and safe placeholders only.
- Secrets live in AWS Secrets Manager and reach pods through External Secrets Operator; they are never committed as plaintext Kubernetes Secret values.

### 7.7 Service quality

- Every server runtime exposes or implements `/healthz`, `/readyz`, and `/metrics`; workers may expose an internal health server.
- Images use pinned lockfiles, multi-stage builds, non-root users, graceful shutdown, and explicit resource requests/limits.
- Logs are structured JSON and include `service`, `environment`, `trace_id`, `request_id`, and safe domain identifiers.
- No step may disable linting, type checks, tests, migrations, security checks, or contract validation to obtain a green build.

### 7.8 Mobile security and resilience

- No private API key, provider secret, OpenAI key, payment secret, video secret, or signing credential may be bundled in either app.
- Access and refresh material use approved secure storage; sensitive values are excluded from device logs, crash reports, analytics, clipboard flows, and screenshots where platform controls permit.
- Certificate pinning is a threat-model decision, not an automatic control; correct TLS validation is mandatory either way.
- Mobile mutations reuse stable idempotency keys across safe network retries.
- Local caches contain minimum necessary data, are user-scoped, expire, and are purged on logout/account switch.
- Rooted/jailbroken-device detection, device attestation, and screenshot blocking may be defense-in-depth but never replace server authorization.

### 7.9 Recurring coaching package invariants

- A package may start on any trainer-local calendar date from Monday through Saturday. Sunday cannot be a package start or a training day.
- The package window is exactly 21 consecutive calendar days beginning on `start_date`, split into three anchored windows: days 0–6, 7–13, and 14–20. It never resets to a calendar Monday.
- Sunday is always a rest day. Every 21-day package contains three Sundays and 18 Monday–Saturday dates; the number of booked classes is determined by the selected weekly pattern, not by counting all working dates.
- The customer selects exactly one one-hour time on 3–6 distinct Monday–Saturday weekdays. The same weekday and trainer-local start time occurs once in each 7-day window, producing exactly 9–18 sessions.
- Availability responses retain every trainer-published option and expose the status of all three concrete occurrences (`available`, `held`, `booked`, or `unavailable`). A partially blocked option remains visible but cannot be selected.
- Package creation atomically protects all selected occurrences against trainer and client overlap, uses an idempotency key, calculates the full three-window total in integer paise on the server, and requires full upfront payment before the trainer-client engagement becomes active.

## 8. Technology stack

| Area | Required baseline | Implementation notes |
|---|---|---|
| Backend | Supported Node.js LTS, NestJS, TypeScript, Prisma, PostgreSQL 16+, Redis 7+, BullMQ, Socket.IO, OpenAPI | Pin exact compatible versions and commit lockfiles during bootstrap. Use BullMQ for Node-owned background jobs. |
| AI gateway | Python 3.12+, FastAPI, Pydantic, OpenAI SDK, Presidio/custom redaction | Use the Responses API, schema-constrained outputs, code-versioned prompt builders, explicit timeouts, retry limits, circuit breakers, and evals. |
| Media worker | Python 3.12+, SQS client, image/video/OCR/malware tooling | Consume versioned SQS jobs with a DLQ; use a local SQS emulator in development; never consume BullMQ internals from Python. |
| Web | Supported Next.js/React, TypeScript, Tailwind CSS, TanStack Query, Zod, Zustand or Redux Toolkit | Consume generated `fp-contracts` client/types; implement role-aware routing and accessible responsive states. |
| Mobile | React Native + Expo, TypeScript, TanStack Query, Expo Router, Expo Notifications | Primary customer/trainer surface. Reuse contracts and domain behavior, use secure storage, support deep links/offline recovery, and keep secrets out of the bundle. |
| Infrastructure | AWS, Terraform, EKS, Helm, ArgoCD, GitHub Actions, External Secrets Operator, cert-manager | Pin providers/charts/actions by version or immutable SHA; remote Terraform state uses S3 and locking. |
| Observability | OpenTelemetry, Prometheus, Grafana, Loki, Tempo, Sentry, CloudWatch | Standardize semantic attributes, redaction, sampling, retention, dashboards, and alert ownership. |
| Testing | Jest/Vitest, Testcontainers, Playwright, Pytest, k6, contract/schema validators | Tests must cover concurrency, idempotency, security boundaries, provider sandboxes, AI evals, and failure paths. |

Exact package/model versions are deliberately selected and pinned during implementation. Do not blindly freeze examples from the source architecture. Model choice is configuration backed by recorded evaluations for quality, safety, latency, and cost.

## 9. Backend domain boundaries

| Module | Owns |
|---|---|
| `identity` | Credential-provider integration, registration, login/logout, refresh, OTP/password reset, roles, service identities |
| `users` | Customer profile, preferences, goals, health questionnaire and consent references |
| `trainers` | Trainer profile, level, specializations, languages, portfolio, pricing presentation, ratings, status |
| `verification` | KYC/certificates, assessments, background status, verification evidence, badges, appeals |
| `catalog` | Search, filters, ranking, featured/saved trainers, read-optimized discovery views |
| `scheduling` | Availability templates/exceptions, generated slots, holds, buffers, time zones, reschedule requests |
| `booking` | Booking/package state, cancellation, no-show, dispute link, session completion orchestration |
| `payments` | Provider orders/events, refunds, commissions, immutable ledger, invoices, payouts, reconciliation |
| `communication` | Conversations, message state, WebSocket delivery, attachments, reports, masked-call metadata |
| `training` | Exercise library, workout plans/versions/assignments, logs, goals, progress, session notes, measurements |
| `moderation` | Deterministic rules, AI decisions, risk scores, blocks/warnings, reports, actions, review/appeals |
| `notifications` | Templates, preferences, email/SMS/WhatsApp/push/in-app delivery and retries |
| `admin` | Admin RBAC, verification/support work queues, disputes, commissions, feature flags, audit views |

Each module owns its Prisma models or schema namespace, migrations, repositories, application services, authorization policies, contracts, events, and tests.

## 10. Data architecture

### 10.1 Database topology

- Start with one RDS PostgreSQL instance per environment.
- Separate logical schemas by domain: `identity`, `users`, `trainers`, `verification`, `catalog`, `scheduling`, `booking`, `payments`, `communication`, `training`, `moderation`, `notifications`, `admin`, and `audit`.
- Application roles receive least-privilege access. Migration credentials are separate from runtime credentials.
- Use PgBouncer/RDS Proxy only after connection behavior is tested with Prisma and workload patterns.

### 10.2 Required model families

- Identity: users, roles, permissions, role assignments, refresh-token families, OTP challenges.
- Trainer: profiles, levels, certifications, assessments, specializations, verification decisions.
- Scheduling: availability templates, exceptions, slots, holds, reschedule requests.
- Commerce: bookings, packages, package credits, payments, provider events, ledger entries, refunds, payouts, invoices, reconciliation runs.
- Training: sessions, notes, goals, progress metrics, exercises, plans, plan versions, assignments, exercise logs, measurements.
- Communication/safety: conversations, messages, attachments, reports, moderation events, AI alerts, risk scores, enforcement actions, appeals.
- Platform: reviews, complaints, contracts, sponsorships, notifications/preferences, consents, media files, audit logs, feature flags, outbox/inbox records.

### 10.3 Data protection

- Classify fields as public, internal, confidential, sensitive-health, financial, credential, or audit.
- Encrypt storage with KMS and encrypt especially sensitive application fields where threat modeling requires it.
- Separate public media from quarantined/raw media. Never publish an object before all required scans pass.
- Backups inherit encryption and retention controls. Restore tests are mandatory.
- Deletion/export workflows honor legal holds and preserve required financial/audit records through documented anonymization rather than destructive deletion.
- A privacy orchestration worker inventories every domain, exports authorized data to a short-lived encrypted artifact, propagates deletion/anonymization tombstones to media and analytics, records per-domain completion, retries safely, and surfaces legal-hold exceptions.

## 11. Business invariants and state machines

### 11.1 Trainer commercial rules

Initial policy values are configuration with effective dates, not hardcoded branching:

| Level | Client price per hour | Base platform share |
|---|---:|---:|
| Mid | ₹700 | 35% |
| High | ₹1,500 | 30% |
| Pro | ₹4,000 | 20% |

The statement “contract trainers have 5% extra platform share” is ambiguous. Before payment implementation, an ADR must define whether this means five percentage points or five percent of the existing share, plus tax and rounding behavior. Historical bookings keep the policy version and calculated amounts used at purchase time.

### 11.2 Slot hold

```text
open --atomic hold--> held (held_until = now + 10 minutes)
held --verified payment--> booked
held --expiry/payment failure--> open
```

- Only one active hold/booking may cover a trainer and time interval.
- Expiry processing is idempotent.
- Payment success racing with expiry is resolved transactionally from provider truth and the documented state machine.
- Time-zone and daylight-saving behavior is tested even though the initial market is India.

### 11.3 Booking

Use a documented state machine such as `pending_payment`, `confirmed`, `in_progress`, `completed`, `cancelled`, `no_show`, `disputed`, and terminal refund-related states. Every transition records actor, reason, previous/new state, policy version, timestamp, and correlation ID.

### 11.4 Payments and ledger

```text
create order -> provider checkout -> signed webhook -> deduplicate event
-> record payment state -> balanced ledger entries -> confirm booking
-> notification/outbox events -> reconciliation
```

- Client redirects are not proof of payment; verified provider webhooks/provider lookup are authoritative.
- A repeated webhook returns success after confirming the previous outcome and creates no duplicate side effect.
- Refunds and charge corrections use new ledger entries.
- Payout eligibility is derived from completed, undisputed, settled transactions and policy.

### 11.5 Message moderation

```text
authenticate -> persist pending_moderation -> deterministic rules/redaction
-> AI gateway only when necessary -> moderation decision
-> deliver OR block/warn/flag -> audit -> human review/appeal when applicable
```

The release policy must explicitly choose fail-closed versus delayed delivery for each message type. Safety-critical or off-platform-contact enforcement cannot silently fail open.

### 11.6 AI-assisted workout

```text
trainer requests suggestion -> consent/policy check -> redact/minimize
-> AI structured suggestion -> safety validation -> trainer review/edit
-> trainer approval -> versioned assignment -> client visibility
```

AI output is never directly assigned to a client. Trainer approval and authorship/audit metadata are mandatory.

## 12. API and event contracts

### 12.1 API conventions

- Backend base path: `/api/v1`.
- AI gateway base path: `/v1/ai`.
- Authentication: bearer access token for users; workload identity or rotated service credential for internal calls.
- Standardize error envelope, field errors, correlation ID, cursor pagination, sorting/filtering, ETag/version behavior where useful, and `Idempotency-Key` semantics.
- Generate clients from contracts and pin the contract package version in consumers.

### 12.2 Required AI endpoints

- `POST /v1/ai/moderate/text`
- `POST /v1/ai/moderate/image`
- `POST /v1/ai/assist/workout-plan`
- `POST /v1/ai/assist/trainer-profile`
- `POST /v1/ai/assist/client-support`
- `POST /v1/ai/insights/progress`
- `POST /v1/ai/summarize/session-notes`
- `POST /v1/ai/summarize/reviews`

The reviews endpoint is included explicitly because it appears in the architecture inventory even though later source prompts omitted it.

### 12.3 Event conventions

- Use past-tense domain facts such as `booking.created`, `payment.captured`, and `message.reported`.
- Version schema independently from event name where possible.
- Events are immutable facts, not commands disguised as events.
- Never put secrets, payment credentials, raw health questionnaires, or full chat/media payloads in events. Reference protected records by ID.
- BullMQ is the Node-internal job system. Autonomous cross-language media jobs use versioned SQS messages with idempotent consumers, visibility timeouts, bounded retries, and dead-letter queues. AI assistance remains authenticated backend-to-gateway HTTP.

## 13. AI gateway constitution

- The gateway is an internal policy enforcement service, not a transparent proxy.
- Prefer the OpenAI Responses API for new work.
- Store prompt builders/templates in code with typed inputs, version control, review, tests, and staged rollout.
- Use Pydantic-backed Structured Outputs and handle refusals, incomplete output, schema incompatibility, timeouts, and provider errors explicitly.
- Set provider-side storage behavior deliberately; the platform default is `store: false` unless approved policy and consent require otherwise.
- Send a privacy-preserving hashed safety identifier when appropriate; never send raw email/phone as that identifier.
- Pin a model configuration per feature only after golden-set evaluations. Do not couple contracts to a model name.
- Enforce per-feature token ceilings, request deadlines, concurrency limits, rate limits, monthly budgets, and circuit breakers.
- When the AI budget is exhausted, disable noncritical assistance while deterministic moderation remains available; define the critical-safety fallback separately.
- Maintain eval datasets for contact detection, medical-boundary refusal, workout safety, injection resistance, multilingual behavior, structured-schema adherence, latency, and cost.
- Every internal AI capability has an authorized backend orchestration endpoint before it is exposed to a product client. Mobile/web never call the AI gateway directly.

Authoritative implementation references:

- [OpenAI text generation and code-versioned prompts](https://developers.openai.com/api/docs/guides/text)
- [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [OpenAI safety best practices](https://developers.openai.com/api/docs/guides/safety-best-practices)
- [OpenAI production API-key practices](https://developers.openai.com/api/docs/guides/production-best-practices#api-keys)
- [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data)

## 14. AI safety rules and required disclosure

AI must not provide or be presented as providing:

- Medical diagnosis or disease treatment.
- Medication, steroid, or unsafe supplement recommendations.
- Clinical diets for medical conditions.
- Physiotherapy prescriptions without an appropriately qualified human.
- Automated enforcement for serious cases without review and appeal.

AI-generated workout, progress, summary, and support output must carry context-appropriate wording equivalent to:

> AI-generated suggestion. A qualified trainer must review it before use. It is not medical advice. Stop exercise and seek appropriate professional help if symptoms or pain occur.

The exact customer-facing copy requires product/legal review and localization; this statement defines the minimum meaning, not final legal wording.

## 15. Security and compliance boundaries

### 15.1 Identity and authorization

- Select the customer identity provider in Phase 1 through an ADR. The backend `identity` module always owns platform user mapping, roles, authorization, session/audit policy, and account lifecycle.
- Short-lived access tokens, rotating refresh-token families, replay detection, rate limits, and revocation are required.
- Admins require MFA and stricter session/network controls.
- Authorization is enforced server-side at route and resource levels. UI hiding is never authorization.
- Service-to-service authentication begins with rotated credentials if necessary and should move to workload identity/mTLS where supported.

### 15.2 Secrets

- Secret paths follow `fp/{environment}/{domain}` and use least-privilege IAM/IRSA.
- External Secrets Operator materializes only the fields needed by each workload.
- Rotation runbooks cover database, Redis, JWT/signing keys, OpenAI, payment, video, notification, and storage credentials.
- GitHub Actions uses OIDC to AWS; do not store long-lived AWS access keys in GitHub secrets.

### 15.3 Application and supply-chain security

- HTTPS, secure cookies, CSRF protection where cookie auth is used, strict CORS, Helmet/security headers, rate limiting, request/body limits, schema validation, and output encoding are mandatory.
- Signed uploads enforce size, MIME and magic-byte validation, checksum, short expiry, and quarantine destination.
- CI includes secret scanning, SAST, dependency/license review, SBOM generation, container scanning, IaC scanning, and signature/provenance controls.
- Production images and third-party actions/charts are pinned and reviewed.

### 15.4 Privacy and India launch readiness

- Record explicit, versioned consent for sensitive data and AI-assisted monitoring.
- Implement data access/export, correction, deletion/anonymization, retention, legal hold, and consent withdrawal workflows.
- Define handling for health information, minors, emergencies, and cross-border processors before collecting those data.
- Human reviewers see only the minimum data necessary and every access/action is audited.
- Legal counsel must validate privacy, marketplace, KYC, payment aggregation, tax, refund, trainer classification, consumer-protection, and health-disclaimer obligations before launch. Technical controls support compliance but do not declare it.

## 16. Media and video boundaries

- Upload directly to a private quarantine bucket/prefix using a short-lived signed URL.
- Validate checksum, claimed MIME, magic bytes, dimensions/duration, and size.
- Run malware scan, OCR, contact/PII detection, QR detection, and required transformations before promoting to a published/private-safe location.
- Before any image is sent for AI processing, strip metadata and mask detected text, QR/contact data, faces, and other policy-defined identifiers in a derivative. If reliable pixel redaction cannot be established, do not send the image to AI; keep it quarantined for deterministic/manual handling.
- Maintain explicit media states such as `requested`, `uploaded`, `scanning`, `rejected`, `ready`, `deleted`, and `quarantined`.
- Use short-lived signed delivery URLs and authorization checks; never expose raw bucket paths.
- Use a managed video provider initially. Backend issues a short-lived token only after verifying booking, participant, allowed join window, and session status.
- Do not record raw audio/video by default. Recording requires a separate purpose, consent, retention policy, access controls, and security review.

## 17. Local development standard

The local stack must provide:

- PostgreSQL 16 with persistent data and readiness check.
- Redis 7 with health check.
- MinIO with quarantine and published buckets.
- Mail testing service.
- Optional provider emulators/sandbox adapters where practical.
- A pinned local SQS-compatible emulator with media queue and dead-letter queue.
- Migration and seed jobs that run explicitly and fail visibly.
- Compose profiles for infrastructure-only, backend, AI/media, web, and full stack.

`depends_on` alone is not readiness. Services must retry dependencies safely and Compose must use health conditions where supported.

Mobile development must support physical devices and emulators without hardcoding `localhost`: document platform-specific local API addresses, TLS strategy, test accounts, deep-link schemes, and notification/video sandbox setup.

## 18. CI/CD and GitOps

### 18.1 Pull request gates

Every applicable repository runs:

1. Format/lint.
2. Type/schema validation.
3. Unit tests.
4. Integration/contract tests.
5. Build/package.
6. Secret, dependency, license, and static security scans.
7. Docker build and smoke test for deployables.
8. Artifact/SBOM publication on protected release workflows.

Infrastructure also runs Terraform formatting/validation/lint/security/plan and Helm lint/template/schema/policy validation.

### 18.2 Deployment flow

```text
merge to protected branch
-> build immutable image
-> scan/sign/push to ECR
-> update environment image digest in fp-infra
-> ArgoCD detects commit
-> pre-deploy migration/compatibility gate
-> progressive rollout
-> readiness/SLO smoke checks
-> promote or automatically rollback
```

- Database migrations are backward-compatible with the currently running and next application versions.
- Destructive schema cleanup occurs only after all readers have migrated and rollback windows expire.
- Production promotion requires approval and evidence from staging.

Mobile delivery uses a separate controlled pipeline: signed internal builds -> device test matrix -> TestFlight/Play internal track -> staged beta -> store review -> phased production rollout. Signing certificates, provisioning profiles, Play credentials, and EAS tokens live only in approved secret stores. Over-the-air updates must obey native-runtime compatibility and rollback policy.

## 19. Observability and initial SLO framework

Track at minimum:

- HTTP/WebSocket latency, request rate, error rate, saturation, connection count, and delivery acknowledgement latency.
- Database connections/locks/slow queries, Redis latency/memory, queue depth/age/retries/DLQ.
- Slot conflicts, hold expiry, booking conversion, webhook verification/failure/lag, ledger imbalance, reconciliation mismatch, payout failure.
- AI latency, refusal/error/schema-failure rate, redaction counts, token usage, cost, budget, moderation disagreement and appeal outcomes.
- Media processing time, rejection reason, malware/OCR failures, quarantine age.
- Video token failures and join success without recording content.

Initial SLO targets must be finalized from product needs and load tests. At minimum define availability, p95/p99 latency, error-budget policy, queue-age limits, payment-webhook processing time, and recovery objectives for every production-critical flow.

## 20. Testing constitution

### 20.1 Required test layers

- **Unit:** state transitions, commission/rounding, ledger balancing, slot logic, permission policy, moderation rules, redaction, prompt builders.
- **Integration:** real PostgreSQL/Redis via containers, migrations, repository constraints, outbox/inbox, queue retries, provider adapter contracts.
- **Contract:** OpenAPI/AsyncAPI validation, generated-client compilation, consumer/provider compatibility, webhook fixtures.
- **End-to-end:** registration/login, trainer approval/discovery, availability, concurrent hold, sandbox payment, confirmed booking, chat moderation, session token, workout assignment, refund/payout, admin actions.
- **AI evals:** expert-reviewed golden sets, unsafe/medical boundary, multilingual contact detection, prompt injection, refusal and schema handling, cost/latency thresholds.
- **Security:** authorization matrix, IDOR, injection, upload bypass, replay, secret exposure, dependency/container/IaC scans.
- **Performance/resilience:** search, slot reads, concurrent booking, webhook bursts, WebSocket fanout, moderation backlog, provider timeouts, failover behavior.
- **Mobile:** iOS/Android unit and component tests, emulator/simulator smoke tests, physical-device checks for camera/push/video/deep links, foreground/background transitions, offline/slow-network recovery, secure-storage/logout behavior, and release-build testing.

### 20.2 Critical mandatory tests

- Two clients racing for one slot result in at most one confirmed booking.
- Retrying the same booking/payment request returns the original result without duplicate effects.
- Replaying a payment webhook creates no duplicate booking, ledger, refund, notification, or payout.
- Ledger entries balance for payment, commission, tax, refund, dispute, and payout scenarios.
- Unauthorized users cannot access another user's booking, health, message, media, session token, or progress data.
- OpenAI key is absent from every non-gateway image, manifest, pod, client bundle, log, and repository.
- AI is unavailable without causing unsafe direct assignment or accidental fail-open moderation.

## 21. Delivery phases

| Phase | Outcome | Principal repositories | Exit gate |
|---|---|---|---|
| 1. Foundation | Contracts, local dependencies, backend platform, database, identity, base profiles | `fp-docs`, `fp-contracts`, `fp-infra`, `fp-backend` | Authenticated API runs locally with validated contracts, migrations, health/metrics, tests, and images |
| 2. Marketplace Core | Discovery-to-confirmed-booking vertical slice with payment ledger and a responsive reference/web operations surface | `fp-backend`, `fp-web`, `fp-contracts` | Sandbox payment confirms exactly one booking and balanced ledger under retries/concurrency; contracts are ready for retrying mobile clients |
| 3. Communication & Safety | Realtime chat, deterministic/AI text moderation, reports, managed video tokens | `fp-backend`, `fp-ai-gateway`, `fp-web` | Messages follow declared moderation policy; AI boundary/key isolation and review tooling are proven |
| 4. Training & Progress | Trainer-authored workout and progress lifecycle with customer/trainer dashboards | `fp-backend`, `fp-web` | Authorized trainer assigns a versioned plan; client logs work and views verified progress |
| 5. AI & Media Expansion | Full AI assistance with authorized consumers, safe media and privacy fulfillment, and primary iOS/Android customer/trainer application | `fp-ai-gateway`, `fp-media-worker`, `fp-mobile`, consumers | AI eval/safety gates, image redaction, export/deletion, and media quarantine pass; recovery/onboarding/privacy and critical mobile flows work on iOS and Android devices |
| 6. Production Readiness | AWS platform, GitOps, observability, security, analytics, load and launch gates | `fp-infra`, all repos, `fp-analytics`, `fp-load-tests` | Staging proves deploy/rollback/restore/SLO/security; production checklist is approved |

The atomic execution order and per-step DoD are defined in the companion implementation guide. A later phase may begin only when its hard dependencies and relevant prior exit gates are satisfied.

## 22. Architecture decisions required before dependent work

| Decision | Recommended default | Must be resolved before |
|---|---|---|
| Product/repository naming | Product “GymBro”; technical repos retain `fp-*` | Repository publication |
| Identity provider | Managed identity with backend-owned role/profile mapping | Identity endpoint implementation |
| Payment/payout provider | Provider adapter; choose Razorpay or Cashfree after marketplace/payout review | Payment order/webhook work |
| Contract trainer extra share | Effective-dated policy with explicit percentage-point semantics | Commission/ledger implementation |
| Video provider | Managed 100ms/Agora/Daily/LiveKit Cloud; avoid self-hosting initially | Session video token integration |
| Notification vendors | SES/email, selected SMS/WhatsApp provider, FCM/APNs | Production notification delivery |
| Trainer KYC/background provider | Adapter plus manual fallback | Verification automation |
| Cross-language queue | BullMQ inside Node; SQS plus DLQ for autonomous Python media jobs; HTTP for synchronous AI gateway calls | Recorded in the foundation transport ADR before worker work |
| Data/AI retention | Minimize, `store: false` for AI by default, explicit retention matrix | Any sensitive production data |
| Minors/health/emergency policy | Restrict until legal/product controls are approved | Relevant onboarding fields/flows |
| EKS tenancy/accounts | Separate AWS accounts or strongly isolated environments | Terraform backend/bootstrap |
| RTO/RPO and backup regions | Product-defined and tested | Production infrastructure |

ADRs must record context, alternatives, decision, consequences, owner, date, and review trigger.

## 23. Global Definition of Done

A service or feature is complete only when all applicable items are true:

- Contract and authorization behavior are documented and validated.
- Configuration schema and safe `.env.example` are present.
- Database migration, rollback/forward strategy, indexes, constraints, and seed/fixture changes are reviewed.
- Happy path, validation, authorization, idempotency, concurrency, provider failure, retry, and recovery tests pass.
- Health/readiness/metrics, structured logs, traces, dashboards, and alerts cover the new behavior.
- Docker image builds reproducibly, runs as non-root, handles shutdown, and passes a smoke test.
- Kubernetes values, probes, resources, policies, and secret references exist for deployable services.
- No secrets or unnecessary PII appear in code, artifacts, telemetry, events, or AI requests.
- Accessibility and responsive/loading/empty/error states are complete for UI work.
- Mobile work additionally covers secure storage, offline/retry behavior, deep links, foreground/background transitions, permissions, supported iOS/Android versions, and device-level verification where applicable.
- Runbooks and ADRs are updated where operational behavior or architecture changed.
- CI is green and verification evidence is recorded in the pull request.

## 24. Execution Mode protocol

After these documents are accepted, the project enters **Execution Mode**.

When the user says `Execute Step X.Y`, the coding agent must:

1. Read Step X.Y and its DoD in `step-by-step-implementation-guide.md`.
2. Re-read every applicable non-negotiable rule and boundary in this document.
3. Inspect the current target repository and preserve unrelated/user changes.
4. Implement only the files, code, configuration, migrations, and tests required by that step.
5. Do not pre-implement later steps, create unrelated repositories, deploy externally, or broaden scope without authorization.
6. Run the smallest sufficient verification plus every command named by the step.
7. Report changed files, verification results, assumptions, and any blocked DoD item.
8. Stop and wait for confirmation before executing the next numbered step.

If a step's prerequisite is missing, do not silently recreate prior work. Report the exact dependency and wait for direction unless the missing item is a harmless, clearly implied local prerequisite within the same step.
