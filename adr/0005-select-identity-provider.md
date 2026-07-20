# ADR 0005: Select Amazon Cognito User Pools behind a backend-owned identity boundary

- **Status:** Accepted
- **Decision date:** 2026-07-20
- **Owner:** Identity and Security
- **Approvers:** Platform Architecture, Mobile Engineering, Backend Engineering, Privacy
- **Review trigger:** Cognito cannot meet an approved authentication/recovery/session SLO, required India-region/data obligations, migration/export needs, or supported mobile/admin authentication flow.

## Context

GymBro needs mobile-first registration, verification, login, recovery, token refresh/revocation, multi-device behavior, and stronger administrator authentication. Building credential storage and account-recovery security in the product backend would add avoidable risk. At the same time, platform UUID identity, roles, consent, account status, audit, and resource authorization cannot be delegated to a user-interface SDK or provider group alone.

## Decision

Use Amazon Cognito User Pools as the initial human credential and token issuer. Keep it behind an identity adapter so contracts and domain code do not depend on provider-specific SDK types. Verify provider capabilities, quotas, region, recovery behavior, export/migration path, and refresh-token replay controls during Step 1.17 before production configuration is accepted.

Use the OAuth 2.0/OIDC authorization-code grant with PKCE for iOS/Android and browser flows. Native apps use the system authorization session and store tokens only in approved Keychain/Keystore-backed secure storage. Configure separate public app clients without embedded secrets, enable refresh-token rotation and revocation, and keep any retry grace period short and tested. Administrator identities require MFA and stricter session/access policy.

`fp-backend` remains authoritative for:

- mapping provider `sub` to a platform UUID user;
- customer/trainer/admin roles and resource-level authorization;
- account status, consent references, terms versions, audit history, and deletion/export orchestration;
- platform session/device records, revocation decisions, and replay/risk signals;
- enumeration-safe registration/recovery APIs and provider-independent error contracts.

Cognito groups are not the source of truth for platform RBAC. Service-to-service identities are separate and move toward AWS workload identity/mTLS; they are not Cognito human users.

## Consequences

- The platform avoids storing password verifiers and gains a managed issuer integrated with AWS.
- Provider availability, quotas, message delivery configuration, and user migration become explicit dependencies.
- Local/CI tests need a standards-compatible fake adapter; integration tests need an isolated non-production user pool.
- Backend authorization and account lifecycle remain required even when a token is valid.

## Rejected alternatives

- **Custom password/OTP authority in PostgreSQL:** rejected due to credential, recovery, abuse, and compliance risk.
- **Self-hosted Keycloak initially:** rejected due to operational load before a proven customization need.
- **Provider groups as platform roles:** rejected because domain authorization, history, and resource ownership require backend control.
- **Mobile-only SDK authorization:** rejected because every protected resource must be server-authorized.

## Test and compliance implications

- Test PKCE, issuer/audience/signature validation, key rotation, expiry, clock skew, refresh/replay handling, logout/revocation, multi-device, disabled/deleted accounts, MFA, recovery enumeration, and provider outage.
- Authorization matrices must prove token possession alone cannot cross account, booking, health, message, media, or admin boundaries.
- No token, OTP, recovery secret, or credential may enter logs, analytics, crash reports, URLs, or source control.
- Before production, run a documented user export/migration and outage/fallback exercise.

## Related documents

- [Security architecture](../architecture/security.md)
- [Privacy architecture](../architecture/privacy.md)
- [Customer journeys](../product/user-flows.md)
- [Trainer journeys](../product/trainer-flows.md)
- [AWS Cognito PKCE documentation](https://docs.aws.amazon.com/cognito/latest/developerguide/using-pkce-in-authorization-code.html)
- [AWS Cognito refresh-token rotation documentation](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-refresh-token.html)
- [AWS Cognito token revocation documentation](https://docs.aws.amazon.com/cognito/latest/developerguide/token-revocation.html)
