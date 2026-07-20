# Trainer Product Flows

## Product posture

iOS and Android are the primary trainer products. Workflows must support secure multi-device use, interrupted onboarding, client visits with weak connectivity, background/reconnect, conflict-safe drafts, accessible controls, and explicit separation between public profile, private verification evidence, trainer-private notes, and customer-shared data.

These are intended flows and acceptance checkpoints, not implemented screens.

## 1. Identity and trainer application

1. Trainer authenticates through the same Cognito PKCE boundary as customers.
2. Backend creates/maps a UUID platform user; trainer starts an application rather than self-granting the trainer role.
3. Onboarding captures only approved profile, specialty, language, experience, service, location/time-zone, pricing presentation, terms/consents, and verification evidence.
4. Long forms are resumable; uploads go to quarantine; status is explicit (`draft`, `submitted`, `needs_information`, `under_review`, `approved`, `rejected`, `appealed`).
5. Backend grants trainer capabilities only after an authorized decision.

Failure/recovery:

- duplicate submit/retry returns the same application result;
- app termination preserves a safe draft without leaking evidence into logs/cache previews;
- expired upload parameters are renewed without creating orphan media;
- stale admin/trainer edits conflict rather than overwrite;
- rejection shows permitted reason and appeal/correction route without exposing reviewer-private evidence.

Credential and platform-role ownership follows [ADR 0005](../adr/0005-select-identity-provider.md).

## 2. Public profile and portfolio

Trainer edits a private draft and previews the public projection before publishing. Only approved certifications/badges/portfolio derivatives appear publicly; raw KYC/background/certificate evidence, contact information, and internal risk notes never do. Pricing renders from server integer paise/policy, not a client float.

Optional AI can suggest profile wording only after purpose/consent and redaction. Trainer reviews/edits before publish; claims remain subject to verification and policy. AI unavailability leaves the manual editor fully usable.

## 3. Availability and schedule

1. Define IANA time zone, recurring availability, exceptions/leave, buffers, service mode/location, and effective dates.
2. Preview generated slots with DST/time-zone behavior even if launch market is India.
3. Save using version/optimistic concurrency; app preserves local changes on conflict.
4. Existing confirmed bookings are never silently invalidated by template edits.
5. Upcoming schedule combines held/confirmed/session states without exposing another trainer's data.

Offline editing may remain local draft, but server confirmation is required before showing availability as published. Push is non-authoritative; opening schedule re-fetches.

## 4. Booking decisions and lifecycle

Trainer sees authorized booking/customer summary, session time/mode, policy, and payment/confirmation state without sensitive payment credentials. Actions such as accept where policy allows, reschedule response, cancellation, check-in, no-show, completion, dispute/report, and support escalation require valid state, reason, idempotency, and confirmation of consequences.

Trainer cannot mark a session completed early to trigger payout. Backend session/payment truth and reconciliation determine eligibility.

## 5. Customer relationship and data access

Trainer accesses only customers with an active approved relationship and only data needed to deliver training. Views distinguish:

- customer-visible/shared profile, goals, approved questionnaire and progress;
- trainer-private notes;
- shared session/workout notes;
- unavailable/redacted fields.

Relationship expiry/revocation removes future access and purges unauthorized mobile cache while preserving required history under policy. Trainer cannot browse customers globally or retain exported copies outside approved flows.

## 6. Chat and safety

Trainer chat uses REST history plus authenticated WebSocket, client-generated message IDs, pending moderation, reconnect/catch-up, and minimal push. No pending message reaches the recipient. Off-platform contact and other policy categories follow deterministic/AI policy; AI failure never creates an unsafe fail-open. Trainer can report content and see permitted enforcement/appeal status.

See [ADR 0007](../adr/0007-moderation-delivery-and-fallback-policy.md).

## 7. Conduct a session

1. Join is enabled only for an authorized booking/session/time window.
2. Backend issues a short-lived provider token; the app handles camera/microphone denial and weak-network recovery.
3. Trainer records approved attendance/session state and separate private/shared notes.
4. Session completion is idempotent, auditable, and cannot bypass customer dispute/no-show/payment policy.
5. Recording is off by default; future recording requires a separate approved purpose/consent/retention path.

## 8. Create and assign workouts

1. Select customer with an active relationship and review authorized goals/constraints.
2. Create a draft from approved exercise library with sets/reps/load/time/rest/RPE, instructions, schedule, progression, and safety notes.
3. Optional AI may create a structured suggestion only from minimized authorized context.
4. Trainer reviews every suggestion, edits/rejects/imports, and remains the recorded author/approver.
5. Publish creates an immutable plan version; assignment selects version/effective dates and is idempotent.
6. Later edits create a new version; old assignments/history remain reproducible.

AI never auto-assigns. It does not diagnose or prescribe clinical treatment. Unsafe/medical-boundary output is rejected and displays approved safety guidance. See [AI architecture](../architecture/ai-architecture.md).

## 9. Exercise logs and progress review

Trainer reviews authorized logs, adherence, measurements, charts, and shared notes with units/source/time range/missing data. Comments or goal updates are versioned/audited. Optional progress insight is clearly AI-generated, based on disclosed inputs, and cannot become medical advice or change a plan without trainer action.

Trainer access ends with relationship policy; bookmarked/deep-linked stale resources fail safely and cached sensitive data purges.

## 10. Media review

Trainer sees only safe/ready authorized derivatives. Quarantined/scanning/rejected originals are not rendered. Any AI media insight requires customer purpose-specific consent and valid redaction attestation; unreliable redaction means no AI call. Trainer does not receive raw OCR/contact findings unless an authorized workflow requires minimum evidence.

See [ADR 0008](../adr/0008-media-ai-privacy-and-consent.md).

## 11. Earnings, invoices, and payouts

Trainer dashboard shows server-derived integer-paise gross, platform share, tax, refunds/disputes, eligible/held/paid payout, invoice, and reconciliation status by effective policy version. The client never calculates authoritative commission or balance.

Only completed, paid, undisputed/reconciled sessions become eligible per policy. Duplicate provider events or app retry cannot create duplicate payout. Corrections are compensating ledger entries. Provider and contract-trainer-share decisions remain gated in the [ADR register](../adr/README.md).

## 12. Privacy, security, and support

Trainer manages devices/sessions, notification preferences, consent, profile correction, export/deletion, and logout. Sensitive account/payout/evidence/privacy actions require recent authentication. Export is protected/expiring; deletion shows legal/financial retention exceptions honestly.

Lost device/account compromise revokes sessions/devices and support verifies identity through an approved non-social-engineerable workflow. No token, KYC evidence, health data, chat, or payment detail appears in logs/crash/push.

## Critical acceptance checkpoints

- Supported iOS/Android physical devices pass onboarding/upload, schedule, chat, video, workout drafting/assignment, progress, and earnings flows under background/slow/offline conditions.
- An unapproved applicant cannot access trainer/client functions.
- Trainer cannot access an unrelated or expired customer's sensitive records.
- Stale schedule/plan/profile edits conflict without losing the local draft.
- AI output never auto-publishes/assigns or bypasses consent/redaction/safety.
- Financial views match backend ledger/reconciliation and never use floating-point authority.
- Private evidence/notes and quarantined media never appear in public/customer projections.

## Related documents

- [Architecture overview](../architecture/overview.md)
- [Security architecture](../architecture/security.md)
- [Privacy architecture](../architecture/privacy.md)
- [Customer flows](user-flows.md)
- [Administrator flows](admin-flows.md)
