# Customer Product Flows

## Product posture

iOS and Android are the primary customer channels. Web may provide responsive fallback, but launch-critical customer journeys must work on supported physical devices, intermittent networks, app suspension/termination, multiple devices, secure token storage, accessible text/screen-reader settings, and recoverable permission denial.

These are intended flows and acceptance checkpoints, not implemented screens.

## 1. App start and authentication

1. App requests a rate-limited, non-user-specific bootstrap before login.
2. It applies maintenance, minimum/recommended version, store update, and approved legal/support links without receiving account flags.
3. Customer chooses sign-up/sign-in through Cognito authorization code with PKCE in a system session.
4. App securely stores resulting material in Keychain/Keystore-backed storage and fetches the backend platform user.
5. Backend maps provider identity to one UUID, evaluates account/consent state and role, then returns only authorized data.

Failure/recovery:

- offline start shows cached non-sensitive shell/status and retry, never stale privileged content;
- cancelled/expired/wrong-state authorization returns safely without leaking codes/tokens;
- token refresh races coalesce; replay/revocation logs out and purges user cache;
- account switch purges prior user queries, media, sockets, and local drafts not explicitly retained;
- recovery start is enumeration-safe and OTP/reset is rate-limited, expiring, and attempt-bounded.

Identity details are governed by [ADR 0005](../adr/0005-select-identity-provider.md).

## 2. Profile, safety questionnaire, and consent

1. Customer adds minimal profile, time zone, preferences, goals, and only approved questionnaire fields.
2. Each sensitive/AI/media purpose displays versioned, localized disclosure and optionality.
3. Customer grants or declines purposes independently and can revisit them in settings.
4. App uses resumable steps and saves conflict-safe drafts without logging sensitive values.

Do not collect minors/health/emergency fields before the gated policy in the [ADR register](../adr/README.md). Declining optional AI/media cannot silently block unrelated marketplace functionality.

## 3. Discover and evaluate trainers

1. Browse/search verified public trainer projections with cursor pagination.
2. Filter by specialty, language, level, price, availability, delivery mode, and other approved fields.
3. Open profile with verified status, experience, approved portfolio derivatives, pricing in rupees rendered from integer paise, rating/review summary, and policy information.
4. Save/unsave idempotently and compare without exposing hidden verification evidence/contact details.

Empty, loading, pagination retry, stale profile, unavailable trainer, and poor network have explicit accessible states. Ranking/sponsorship is disclosed and does not expose sensitive signals.

## 4. Select slot, hold, and pay

1. Customer views slots in local time with trainer time zone and unambiguous date/duration.
2. Selecting a slot requests an atomic server hold and returns authoritative expiry.
3. Checkout displays integer-paise-derived price, currency, taxes/fees/discount, cancellation/refund policy, provider, and total.
4. App reuses one stable idempotency key across safe booking/order retries.
5. Customer completes provider checkout.
6. App treats redirect as pending, re-fetches server state, and waits for verified webhook/provider truth.
7. Backend records balanced ledger entries and confirms at most one booking.

Failure/recovery:

- another customer wins the race: show unavailable and refresh alternatives;
- app backgrounds/terminates: resume from booking/order ID, never create a second order;
- redirect lost/provider delayed: show processing with pull-to-refresh/support path;
- hold expires/payment succeeds race: show only backend reconciled state;
- duplicate tap/network retry/webhook replay: no duplicate booking, journal, notification, or refund.

## 5. Booking lifecycle

Customer sees authoritative upcoming/history status, join window, policy, invoice/receipt where available, and available cancellation/reschedule/report/dispute actions. Each mutation is idempotent and previews consequence/refund before confirmation. Push/deep links re-fetch and validate ownership; stale or wrong-account links fail safely.

## 6. Chat and reporting

1. Open only a conversation linked to an authorized relationship/booking.
2. REST hydrates ordered history; authenticated WebSocket adds reference updates.
3. Send uses a client-generated ID and first appears as sending/pending moderation.
4. Recipient cannot see content until policy marks it deliverable.
5. Sender sees honest delivered/warned/blocked/review-required outcome and permitted explanation/action.
6. Reconnect/background recovery fetches after the last server cursor without duplicates.
7. Customer can report authorized content with reason and track allowed status.

AI outage never auto-delivers a message that required AI. Push contains no raw chat. See [ADR 0007](../adr/0007-moderation-delivery-and-fallback-policy.md).

## 7. Join and complete a session

1. Booking detail enables join only for an eligible participant, state, and time window.
2. App requests a short-lived least-privilege provider token from backend.
3. Camera/microphone education and denial recovery precede join.
4. Session UI handles weak network, backgrounding, reconnect, token expiry, and support/report options.
5. Backend/session truth—not client duration alone—drives completion and later payout eligibility.

Recording is off by default. Any future recording needs separate purpose, consent, retention, and review.

## 8. Workout and progress

1. Customer views only trainer-approved published plan versions and effective assignment.
2. Log exercise/set/repetition/load/duration/RPE or approved fields offline-capably with client IDs and safe sync.
3. Conflict preserves input and clearly resolves server/client state; retries never duplicate logs.
4. Progress charts state unit, time range, missing data, source, and non-medical interpretation.
5. Session notes expose only customer-shared content, not trainer-private notes.

AI suggestions are labeled, not medical advice, and never bypass trainer approval. Pain/symptom cues show approved stop/seek-help guidance rather than diagnosis.

## 9. Progress media and optional AI

1. Explain upload purpose, visibility, retention, and separate AI-processing option before permission/upload.
2. Backend authorizes a short-lived quarantine upload; app resumes safely without exposing bucket credentials.
3. UI displays uploading/scanning/quarantined/rejected/ready/deleted states.
4. Media is not viewable as safe before scans complete.
5. AI use occurs only for current consent and an attested pixel-redacted derivative; unreliable redaction means no AI call.
6. Customer can withdraw future optional processing and request deletion subject to legal/retention status.

See [ADR 0008](../adr/0008-media-ai-privacy-and-consent.md).

## 10. Privacy, security, and account settings

Customer can manage notification preferences/devices, active sessions, consent history/withdrawal, correction, data export, deletion status/cancel where allowed, support/legal links, and logout. Export requires recent authentication and produces a short-lived protected download. Deletion clearly shows per-domain progress or legal-hold exception and does not falsely promise immediate erasure.

## Critical acceptance checkpoints

- Critical flows pass supported iOS and Android physical-device tests, accessibility, foreground/background/termination, slow/offline/retry, and account-switch scenarios.
- No client bundle/log/crash/push contains provider secrets, OpenAI key, tokens, raw health/chat/payment data, or another account's cache.
- Concurrent booking confirms at most one customer; payment retry/replay produces one financial effect.
- Chat pending content never reaches the recipient; AI failure follows the declared fallback.
- Unapproved workouts and unsafe/quarantined media never become customer-visible.
- Authorization prevents access to another customer's booking, message, session token, progress, media, invoice, or privacy artifact.

## Related documents

- [Architecture overview](../architecture/overview.md)
- [Security architecture](../architecture/security.md)
- [Privacy architecture](../architecture/privacy.md)
- [Trainer flows](trainer-flows.md)
