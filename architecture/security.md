# Security Architecture

## Security objectives

Protect customer/trainer/admin identity, health and progress information, chat/media, booking/payment integrity, provider credentials, and administrative evidence across mobile devices, public APIs, internal workloads, CI/CD, and AWS. Controls are required design intent, not evidence of an implemented or certified system.

## Trust boundaries

1. Public iOS/Android/web clients are untrusted and hold no provider/server secret.
2. CloudFront/WAF/ALB is the public edge; only intended web/API/WebSocket/provider-webhook routes are exposed.
3. Backend API/WebSocket enforce identity and resource authorization.
4. Workers, scheduler, AI gateway, media worker, databases, queues, and origins are private.
5. External identity/payment/video/notification/OpenAI providers are separately authenticated processors with bounded data/egress.
6. CI/CD and administrators use short-lived identities, approvals, immutable artifacts, and audit.

## Identity and session security

[ADR 0005](../adr/0005-select-identity-provider.md) selects Amazon Cognito User Pools as the initial human issuer. Use authorization-code grant with PKCE for public iOS/Android/web clients, no embedded client secrets, short-lived access tokens, refresh rotation/revocation, secure mobile storage, and system authorization sessions.

Backend maps provider identity to a platform UUID and owns roles, resource authorization, account/consent status, platform session/device audit, and revocation decisions. Validate issuer, audience/client, signature/JWK rotation, token use, expiry/not-before, and bounded clock skew. A valid token never bypasses resource ownership/relationship checks.

Administrator access requires MFA, least-privilege roles, stricter session duration, protected network/device policy where approved, recent-auth for sensitive actions, and immutable action reasons. Service identities are distinct and use workload identity/mTLS or rotated internal credentials during transition.

## Authorization model

- Default deny at route, application service, repository/query projection, object storage, queue, and admin evidence boundaries.
- Express role plus resource relationship: customer ownership, trainer-client assignment, booking participant, conversation membership, reviewer assignment, or explicit support permission.
- UI hiding is not authorization.
- Prevent enumeration with consistent not-found/forbidden behavior where appropriate.
- Audit access to sensitive evidence and bulk/admin operations.
- Test a complete role/resource/tenant/state matrix for IDOR.

## Secret management

- Production secrets live in AWS Secrets Manager encrypted with KMS.
- External Secrets Operator exposes only fields needed by each workload through least-privilege IRSA/workload identity.
- GitHub Actions authenticates to AWS with OIDC, never long-lived access keys.
- `.env.example` contains names and safe placeholders only.
- Rotate database, Redis, JWT/signing, OpenAI, payment, video, notification, storage, mobile-build, and emergency credentials through owned runbooks.
- Secret scanning covers source, history, images, manifests, logs, generated clients, web/mobile bundles, crash artifacts, SBOM/provenance, and CI output.

`OPENAI_API_KEY` is exclusive to `fp-ai-gateway`; see [ADR 0002](../adr/0002-isolate-openai-gateway.md).

## Network and Kubernetes security

- Deny ingress and egress by default; allow only the documented matrix.
- Keep PostgreSQL/Redis/SQS/S3 origins/AI/media/workers/scheduler private.
- Restrict OpenAI egress to AI gateway through a CNI capability, egress gateway/proxy, or firewall control; basic NetworkPolicy cannot reliably enforce domain destinations alone.
- AWS Load Balancer Controller is the sole ALB lifecycle owner; Terraform owns VPC/EKS/zones/certificates/edge policies, avoiding competing resources.
- Workloads run non-root with read-only/minimal filesystem where compatible, dropped capabilities, seccomp, resource requests/limits, probes, PDB/topology, and pinned images.
- Separate namespaces/service accounts/roles by workload and environment. Production access is audited and break-glass controlled.

## API and realtime security

Require HTTPS, strict CORS/origin policy, schema validation, bounded body/upload size, rate/abuse limits, correlation IDs, safe errors, output encoding, and security headers. Use secure/HttpOnly/SameSite cookies plus CSRF controls only where browser cookie auth is selected; mobile uses bearer flows.

Booking/payment mutations require scoped idempotency keys. Provider webhooks require exact raw-body signature verification, timestamp/replay checks, event deduplication, and state validation. WebSocket handshake/room membership is authenticated and re-authorized on token/account changes; REST catch-up remains authoritative.

## Payment and booking integrity

- Integer paise only, explicit currency, bounds-checked arithmetic.
- Database locks/constraints protect slot holds and confirmation.
- Redirect/client success is never payment proof.
- Provider events and idempotency prevent duplicate booking/journal/refund/payout/notification effects.
- Balanced append-only ledger and independent reconciliation detect discrepancy.
- Provider choice/fund flow/tax/commission policy require the gated decisions in the [ADR register](../adr/README.md).

## Mobile security

- Store tokens only in Keychain/Keystore-backed approved storage; never plain async storage.
- User-scoped local cache is minimal, expires, and purges on logout/account switch.
- Redact device logs, analytics, screenshots where platform controls allow, clipboard, push, and crash reports.
- Push contains minimal references and is never authoritative.
- Deep/universal/App Links validate scheme/host/path/resource after authentication and fail safely for wrong account/stale content.
- Permission denial for camera/photo/notification/microphone/video is usable and recoverable.
- Correct TLS validation is mandatory; certificate pinning/attestation/root detection are threat-model decisions, not substitutes for server authorization.
- Pre-login version/maintenance bootstrap is rate-limited and non-user-specific; authenticated flags use a separate endpoint.

## Media security

Issue short-lived, checksum/size/MIME-bound quarantine upload parameters after authorization. Validate magic bytes and scan before promotion. Delivery uses short-lived authorized URLs and never raw public bucket paths. Unscanned/quarantined media is not delivered. AI receives only attested pixel-redacted derivatives under [ADR 0008](../adr/0008-media-ai-privacy-and-consent.md).

## Supply-chain and delivery security

Pull requests eventually require locked installs, lint/type/test/contract/migration gates, secret/SAST/dependency/license/IaC/container scans, SBOM, provenance/signature, and reproducible non-root image smoke tests. Pin third-party actions/charts/images by reviewed version or immutable digest/SHA.

Trusted releases build once, sign/scan/push immutable ECR digests, and promote the same digest through GitOps. ArgoCD applies reviewed manifests; production needs approval/evidence. Database migrations are backward-compatible and gate rollout. Mobile signing/store credentials stay in approved secret stores and release through controlled TestFlight/Play tracks.

## Telemetry and incident readiness

Structured logs/traces/metrics include service/environment/trace/request and safe record IDs, not raw PII/content/secrets. Define SLOs and alerts for authentication abuse, authorization denial anomalies, webhook failures/replay, ledger mismatch, queue/DLQ, AI budget/redaction, media quarantine, and admin actions.

Before production, complete threat modeling, authorization/IDOR testing, DAST/penetration testing, backup/restore/credential rotation/provider failure drills, incident/runbook ownership, and verified remediation. Legal/compliance review is separate from technical security claims.

## Related documents

- [Privacy architecture](privacy.md)
- [AI architecture](ai-architecture.md)
- [Data model](data-model.md)
- [Service boundaries](service-boundaries.md)
- [Administrator flows](../product/admin-flows.md)
