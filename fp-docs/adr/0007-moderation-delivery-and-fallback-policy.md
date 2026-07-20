# ADR 0007: Hold chat messages until the moderation policy allows delivery

> Implementation note (2026-07-20): AI text and image moderation are deferred by product-owner
> direction through Phase 5. The deterministic backend contact policy and media quarantine,
> OCR/contact/QR checks remain enforced. See
> [the Phase 2–5 verification guide](../program/phase-2-to-5-verification.md). This ADR remains the
> design input for any later AI-moderation implementation; its accepted status does not imply that
> AI moderation routes exist today.

- **Status:** Accepted
- **Decision date:** 2026-07-20
- **Owner:** Trust and Safety
- **Approvers:** Product Safety, Backend Engineering, Mobile Engineering, Privacy, Support Operations
- **Review trigger:** Safety evaluation, appeal outcomes, latency SLOs, legal obligations, or abuse patterns show the delivery/fallback thresholds are inappropriate.

## Context

Marketplace chat can expose users to off-platform contact solicitation, harassment, unsafe health advice, scams, or other prohibited content. AI is probabilistic and can fail because of timeouts, rate limits, circuit breakers, or budget controls. A message must never be described as delivered before the safety policy decides it can reach the recipient.

## Decision

Persist each new message with a client-generated idempotency identifier and `pending_moderation` state before acknowledging the sender. The sender may see a local/persisted pending state; recipients cannot receive or fetch the message body until an idempotent moderation transition marks it deliverable.

The policy pipeline is:

1. Authenticate sender, authorize conversation, validate limits, normalize safely, and persist.
2. Run versioned deterministic rules first for phone/email/UPI/social handles, links, obfuscation, explicit off-platform intent, and high-confidence prohibited patterns.
3. Immediately block deterministic high-confidence prohibited content. Deliver a deterministic low-risk allow only when the versioned policy explicitly says AI is not required.
4. For policy categories requiring AI, send minimized/redacted content and consent/purpose context through the backend to `fp-ai-gateway`.
5. Validate the structured decision and atomically transition to `delivered`, `warned_delivered`, `blocked`, or `review_required`; store only necessary decision/evidence metadata and emit reference-only events.

If AI times out, is rate-limited, returns invalid/refused output, has an open circuit, or lacks budget, a message that required AI remains delayed in `pending_moderation` and is retried within bounded policy. After exhaustion it enters `review_required`/DLQ and alerts operations. It is never auto-delivered because AI failed. Deterministic blocks remain blocked; deterministic no-AI-required allows remain eligible for delivery.

Serious account enforcement is not automatic. Rules/AI may recommend, but an authorized human confirms serious restrictions and users can appeal. Reports can trigger re-review of already delivered content without silently rewriting history.

## Consequences

- Recipient safety is favored over immediate delivery for content that needs review.
- Sender UI, push, WebSocket, REST catch-up, and multi-device state must represent pending/blocked/warned honestly.
- AI outages can increase delay/manual backlog; queue age, decision latency, DLQ, and review capacity need SLOs/alerts.
- Deterministic low-risk paths reduce latency and preserve critical safety behavior during AI budget/provider failure.

## Rejected alternatives

- **Optimistically deliver every message:** rejected because later removal cannot undo exposure.
- **Block every message whenever AI is unavailable:** rejected because deterministic policy can safely resolve some messages and total outage would make chat unusable.
- **Auto-deliver on timeout:** rejected as an unsafe fail-open.
- **Fully automated serious enforcement:** rejected due to probabilistic error, context, and appeal requirements.

## Test and compliance implications

- Golden/adversarial multilingual fixtures cover contact obfuscation, unsafe advice, harassment, false positives, and prompt injection.
- Integration tests cover duplicate jobs, stale transitions, retry, timeout, circuit/budget failure, DLQ, reconnect, multi-device, and recipient non-exposure.
- Measure deterministic and AI decision latency, pending age, block/warn rates, disagreement, overturn/appeal outcomes, and reviewer backlog without logging raw chat.
- Policy versions, actor/reason, old/new state, and human actions are auditable with least-privilege evidence access.

## Related documents

- [Event model](../architecture/event-model.md)
- [AI architecture](../architecture/ai-architecture.md)
- [Security architecture](../architecture/security.md)
- [Customer journeys](../product/user-flows.md)
