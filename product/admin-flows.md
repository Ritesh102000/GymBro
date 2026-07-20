# Administrator and Support Product Flows

## Product posture

The web application is the primary administrator/operations surface. Admin capabilities are permission-specific work tools, not a universal superuser view. MFA, recent authentication, least privilege, evidence minimization, reason capture, optimistic concurrency, immutable audit, and separation of duties apply throughout.

These are intended flows and acceptance checkpoints, not implemented screens.

## 1. Administrator access

1. Administrator authenticates through the approved identity boundary with MFA and stricter session/access policy.
2. Backend maps identity to explicit admin roles/permissions; provider groups/UI routes are not sufficient.
3. Landing page shows only assigned work queues and safe aggregate operational status.
4. Sensitive evidence, bulk export, financial action, feature/emergency policy, or privacy exception may require recent auth, second approval, and reason.

Failure/recovery:

- disabled/expired/revoked admin loses API/WebSocket access promptly;
- unauthorized queue/resource returns non-enumerating denial and audit signal;
- stale concurrent decisions conflict and preserve both reviewers' work;
- break-glass access is time-bound, approved, alerted, and reviewed afterward.

## 2. Trainer verification

1. Reviewer claims/receives an application using a conflict-safe assignment.
2. Public profile draft is separate from protected evidence.
3. Evidence is masked/minimized by default and revealed only for the assigned purpose/permission.
4. Reviewer requests more information, approves, rejects, or escalates with reason code/note limits and policy version.
5. Decision atomically updates status/role eligibility and audit/event references.
6. Appeal creates a distinct review preserving the original decision and evidence lineage.

No administrator can silently alter raw evidence/history or self-approve where separation-of-duty policy forbids it. KYC/background provider selection remains gated in the [ADR register](../adr/README.md).

## 3. Moderation review and appeals

1. Work queue prioritizes alerts/reports by safe risk/category/age/SLA without showing raw content broadly.
2. Authorized reviewer opens minimum message/media/context evidence and existing deterministic/AI decision metadata.
3. Reviewer may uphold/reverse delivery warning/block, warn, apply an approved temporary restriction, escalate, or dismiss with required reason.
4. Serious enforcement requires human confirmation and any required second approval.
5. User appeal is separately assigned; original and new decisions remain immutable/auditable.

AI/rules recommend but do not become the admin actor. Reviewer access/action is audited; copied/downloaded evidence is restricted. Pending-message delivery and AI failure follow [ADR 0007](../adr/0007-moderation-delivery-and-fallback-policy.md).

## 4. Booking and customer/trainer support

Support locates a case through authorized IDs/search with masking and purpose logging, then sees a bounded timeline: slot/hold, booking transitions, participants, provider/payment references, session, notifications, and prior support actions.

Actions such as reschedule/cancel/no-show correction/refund request/dispute escalation require current state, policy version, reason, idempotency, and preview of customer/trainer/financial consequence. Support cannot directly edit append-only event/ledger history. Exceptional correction uses an approved domain command and compensating record.

Impersonation is disallowed by default. If ever approved, it must be explicit, time-limited, visibly bannered, non-credential-capturing, permission-bounded, and fully audited.

## 5. Payment, refund, payout, and reconciliation operations

Finance-authorized roles view integer-paise order/payment/journal/refund/payout/reconciliation projections and provider event verification status. Raw card/payment credentials are never available.

Operational flow:

1. investigate webhook/reconciliation mismatch through immutable references;
2. compare provider lookup/report with internal payment and balanced journal;
3. retry an idempotent technical operation or create an approved compensating command;
4. require reason/approval for manual refund/payout/dispute correction;
5. record resolution and verify reconciliation returns to expected state.

No direct database edits, journal deletion, duplicate payout, or client-redirect-as-proof is allowed. Provider/fund-flow/tax/commission policy must be accepted before corresponding actions exist.

## 6. Privacy request operations

Privacy-authorized staff see export/deletion/withdrawal requests by safe subject reference, domain progress, failure, retention, and scoped legal-hold status. They do not download the customer's export unless the separately approved support purpose requires it.

Staff may retry an idempotent failed domain step, record a lawful exception/hold with approval and expiry/review, or resolve a verified correction dispute. They cannot mark completion while a domain is pending/failed or conceal an exception. Every access/action is audited. See [privacy architecture](../architecture/privacy.md).

## 7. Media quarantine and safety review

Assigned reviewers may see the minimum derivative/evidence needed to resolve malware/format/OCR/contact/face/redaction uncertainty. Raw originals remain separately restricted and are never sent to AI. Approve/reject/reprocess decisions reference scan/redaction policy and preserve source/derivative/attestation lineage.

If reliable pixel redaction is unavailable, admin review may resolve delivery/quarantine but cannot authorize an AI call that violates [ADR 0008](../adr/0008-media-ai-privacy-and-consent.md).

## 8. Configuration and policy administration

Authorized roles manage effective-dated/versioned commission/cancellation/moderation/retention/mobile-version/maintenance/feature/notification policy only through validated commands. Changes require scope, reason, preview/diff, start/end, compatibility, owner, and audit; high-risk/emergency changes need approval and expiry.

Public mobile bootstrap exposes only minimum/recommended version, maintenance, store update, and approved legal/support metadata. Account/role feature flags use an authenticated endpoint; internal cohort definitions/secrets never appear publicly.

Historical bookings/ledgers/decisions retain their original policy version. A configuration change never rewrites history.

## 9. Audit, security, and incident operations

Audit search is permissioned, time/range-bounded, export-controlled, and content-minimized. Records are append-only and include actor/service, action, protected resource reference, reason, previous/new state where allowed, policy/config version, request/correlation, and time. Secrets/raw sensitive content are excluded.

Security/operations dashboards cover auth abuse, denied access anomalies, webhook/reconciliation, queue/DLQ, AI budget/redaction, media quarantine, SLO/error budgets, deployment health, and admin actions. Alerts link to owned runbooks. Incident/break-glass/rollback/restore/rotation/provider-failure drills must be completed before launch.

## 10. Analytics and reporting

Admin/business dashboards use governed `fp-analytics` models, approved dimensions, data freshness/quality indicators, and deletion tombstones. Operational UI does not issue unrestricted production queries or expose small sensitive cohorts/raw health/chat/media. Metric definitions and access are owned, versioned, and auditable.

## Critical acceptance checkpoints

- Complete permission/resource/state matrix proves no admin gains a universal view by UI navigation or forged API IDs.
- MFA/recent-auth, conflict detection, reason, approval/separation, and audit are enforced server-side.
- Verification/moderation/appeal preserves original decisions and minimum evidence.
- Support/finance cannot mutate or delete ledger/provider/audit history; compensating workflows remain balanced/idempotent.
- Privacy completion cannot be falsified and legal holds are scoped/approved/reviewable.
- OpenAI key, provider secrets, tokens, raw sensitive data, and quarantined originals never leak through admin pages, exports, logs, or analytics.
- Keyboard/screen-reader, pagination, loading/empty/error, redaction/masking, session expiry, and stale-action recovery pass web acceptance.

## Related documents

- [Architecture overview](../architecture/overview.md)
- [Security architecture](../architecture/security.md)
- [Privacy architecture](../architecture/privacy.md)
- [Customer flows](user-flows.md)
- [Trainer flows](trainer-flows.md)
