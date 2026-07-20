# ADR 0002: Isolate OpenAI access in `fp-ai-gateway`

- **Status:** Accepted
- **Decision date:** 2026-07-20
- **Owner:** AI Platform and Security
- **Approvers:** Privacy, Backend Engineering, Mobile Engineering, Trust and Safety
- **Review trigger:** Provider strategy changes, regulatory/data-processing obligations change, or the gateway cannot meet an approved SLO.

## Context

AI-assisted moderation, profile/workout assistance, summaries, and progress insights require consistent PII minimization, consent enforcement, safety policy, cost control, prompt/model governance, and audit metadata. Allowing each client or backend module to integrate independently would distribute secrets and create inconsistent safeguards.

## Decision

`fp-ai-gateway` is the only runtime allowed to possess `OPENAI_API_KEY`, import the OpenAI SDK for production calls, or send requests to OpenAI. Mobile and web call `fp-backend`; authorized backend orchestration calls the private gateway; the gateway calls OpenAI.

The gateway is a policy-enforcement service, not a transparent proxy. It must:

- authenticate internal callers and authorize purpose;
- require signed consent/purpose context where applicable;
- deterministically minimize/redact PII before provider processing;
- use versioned code-owned prompt builders and schema-constrained responses;
- validate safety and output schemas, including refusal/incomplete/error states;
- enforce timeouts, bounded retry, circuit breaking, rate/concurrency limits, feature budgets, and `store: false` by default;
- record content-free audit metadata such as prompt/config version, outcome, latency, token/cost estimate, and redaction counts;
- never log raw prompt/response content by default.

Network policy and controlled egress must prevent every other workload from reaching OpenAI. The public contract never exposes model-specific names or provider credentials.

## Consequences

- Safeguards, key rotation, provider migration, evals, and cost controls have one accountable boundary.
- The gateway becomes production-critical for AI functions and needs SLOs, scaling, fallbacks, and incident runbooks.
- Noncritical AI assistance may become unavailable when the gateway/provider/budget fails; business workflows must degrade explicitly.
- Deterministic safety controls must continue where designed, and no consumer may bypass the gateway.

## Rejected alternatives

- **Direct mobile/web OpenAI calls:** rejected due to key exposure, policy bypass, and uncontrolled data processing.
- **Direct calls from each backend module:** rejected due to duplicated safeguards and inconsistent observability.
- **Generic unvalidated proxy:** rejected because it cannot enforce purpose, schemas, prompt versions, or safety boundaries.

## Test and compliance implications

- Secret/dependency/image/manifest scans must prove the key and SDK are absent outside the gateway.
- Network tests must prove only the gateway has approved OpenAI egress.
- Golden and adversarial evals cover redaction, consent, structured output, refusal, injection, safety, latency, and cost.
- AI failure tests prove no unsafe direct assignment, accidental moderation fail-open, or raw content logging.

## Related documents

- [AI architecture](../architecture/ai-architecture.md)
- [Security architecture](../architecture/security.md)
- [Privacy architecture](../architecture/privacy.md)
- [ADR 0008](0008-media-ai-privacy-and-consent.md)
