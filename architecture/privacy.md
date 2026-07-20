# Privacy Architecture

## Principles

GymBro must collect the minimum data necessary for an explicit purpose, disclose that purpose, apply a lawful/approved basis and versioned consent where required, restrict access, define retention, and support access/correction/deletion/withdrawal. This architecture enables compliance review; it does not claim legal compliance or certification.

## Data classes

| Class | Examples | Required treatment |
|---|---|---|
| Public | Approved trainer display name, specialties, verified badge, public portfolio derivative | Explicit publication state; no hidden evidence/contact data |
| Internal | Safe record IDs, workflow state, feature policy | Least privilege; no unnecessary client exposure |
| PII/confidential | Email, phone, address, exact location, identity mapping | Minimize, encrypt/access-control, redact telemetry/AI |
| Sensitive health | Questionnaire, injury/condition disclosure, measurements, progress photos/notes | Explicit purpose/consent, strict relationship access, bounded retention |
| Financial | Orders, invoices, ledger/payout references, tax/KYC fields | Purpose/legal retention, append-only integrity, masked views |
| Credential/secret | Tokens, OTP, device/provider credentials | Never log/analytics; secure stores; rotate/revoke |
| Audit/evidence | Admin actions, decisions, policy versions, legal hold | Immutable/minimized, restricted access, defined retention |

Field classification must drive API projections, database roles/encryption, telemetry, events, AI eligibility, analytics, export/deletion, and reviewer visibility.

## Purpose and consent model

Consent is versioned by subject, purpose, policy/copy version, locale, grant/withdraw time, collection channel, and evidence. Consent for general terms, sensitive training/health data, progress media, chat/media moderation where required, and nonessential AI monitoring are distinct. A blanket onboarding checkbox cannot authorize unrelated future processing.

Withdrawing consent stops new affected nonessential processing and triggers retention/deletion rules. It does not silently erase legally required financial/security/audit history. Product flows must explain optionality and functional consequences without dark patterns.

The minors, health-questionnaire, emergency, cross-border processor, and retention policies remain gated in the [ADR register](../adr/README.md). Affected fields must not be collected before their gate is resolved.

## Identity and account lifecycle

Amazon Cognito holds human credential identity under [ADR 0005](../adr/0005-select-identity-provider.md); the backend holds platform UUID mapping, profile, role, consent, and account state. Recovery is enumeration-safe and sensitive privacy/account actions require recent authentication.

Account disable/deletion revokes sessions/devices, stops new processing, hides mutable public profiles, and initiates domain-by-domain anonymization/deletion. Provider records are reconciled; inaccessible orphan identities are not left active.

## AI data boundary

- Mobile/web never call OpenAI and never hold its key.
- Backend authorizes purpose/resource and sends minimized input to private `fp-ai-gateway`.
- Gateway deterministically redacts contact, payment/government identifiers, address/exact location, and optional names before provider calls.
- Provider storage defaults to disabled; raw prompts/responses are not logged by default.
- Telemetry records safe metadata and redaction counts, not content.
- Nonessential AI requires current purpose-specific consent and can be withdrawn.
- AI output is advisory, subject to schema/safety validation and human review where required.

See [AI architecture](ai-architecture.md) and [ADR 0002](../adr/0002-isolate-openai-gateway.md).

## Media privacy pipeline

All upload media enters private quarantine. Validate file/object, scan malware, run OCR/QR/contact/face/bystander and policy detection, strip metadata, then create a new pixel-redacted derivative and attestation. The AI gateway accepts only that derivative under current purpose/consent. If reliable redaction cannot be established, no AI call occurs. See [ADR 0008](../adr/0008-media-ai-privacy-and-consent.md).

Source, derivative, attestation, delivery, legal hold, and retention have separate authorization/state. Signed URLs are short lived and resource-authorized. Do not record session audio/video by default; recording needs a separate purpose, consent, retention, access, and security/legal review.

## Chat and safety privacy

Raw chat is protected content. Broad events, push, metrics, logs, and AI audit metadata contain references/categories rather than raw text. Deterministic rules inspect only within the authorized safety purpose. AI receives minimized/redacted content only where policy/consent permits. Reviewers see the minimum assigned evidence, access is audited, serious action is human-confirmed, and appeal preserves decision history. See [ADR 0007](../adr/0007-moderation-delivery-and-fallback-policy.md).

## Access and relationship policy

- Customers access their own profile/bookings/payment documents/messages/training/progress/media.
- Trainers access customer sensitive training data only through an active authorized relationship and only the scope required for service.
- Ending/expiring a relationship revokes future access while required shared history follows policy.
- Administrators use task-specific permission and assigned queues; sensitive evidence is masked by default.
- Every bulk export, sensitive evidence access, admin change, legal hold, and privacy exception is audited.

## Data subject workflows

### Access/export

After recent authentication, create a versioned request. An idempotent worker inventories every domain, gathers authorized data, records per-domain status, and produces a short-lived encrypted downloadable artifact. Notify without attaching data. Download requires authorization and expires; retry does not duplicate or mix subjects.

### Correction

Mutable profile/preferences can be corrected with audit/version controls. Derived/rated/verification/financial disputes follow domain review rather than silently rewriting immutable evidence.

### Deletion/anonymization

Revoke sessions, prevent new processing, and propagate a PII-free tombstone to backend domains, Cognito workflow, media, notifications, and governed analytics. Delete/anonymize mutable data; retain only documented legal/financial/security records with identity minimization. Legal holds are scoped, reasoned, approved, visible in status, and released audibly.

### Consent withdrawal

Record withdrawal, stop new affected AI/media/analytics processing, update product behavior, cancel/supersede pending jobs where possible, and apply retention. Never claim data is deleted until each domain reports completion or a clear lawful exception.

## Retention and analytics

Maintain a field/domain retention matrix with purpose, system, owner, access, region/processors, active duration, deletion/anonymization action, legal hold, backup expiry, analytics impact, and audit evidence. Retention must not default to indefinite.

Analytics receives approved minimized events/exports and deletion tombstones. It does not use unrestricted production access or raw health/chat/media by default. Small cohorts and dashboards require re-identification controls. Model/test datasets need purpose, provenance, minimization, access, retention, and leakage review.

## Telemetry and support

Logs/traces/metrics/crash reports cannot contain raw health data, contact details, payment data, tokens, chat, image, prompt/response, or device push token. Use safe identifiers with controlled lookup. Support/admin tools mask sensitive fields and reveal only with reason/permission where approved.

## Pre-production evidence

Before collecting sensitive production data, complete privacy/legal review, processor/subprocessor and cross-border assessment, consent/copy localization, retention approval, access/export/deletion/legal-hold drills, backup deletion behavior, AI/media redaction evaluations, mobile privacy disclosures, and incident/runbook ownership.

## Related documents

- [Data model](data-model.md)
- [Security architecture](security.md)
- [AI architecture](ai-architecture.md)
- [Customer flows](../product/user-flows.md)
- [Trainer flows](../product/trainer-flows.md)
- [Administrator flows](../product/admin-flows.md)
