# Recurring three-week coaching packages

## Product rules

- Trainers publish Monday–Saturday working ranges in their IANA time zone; Sunday is always a rest day. Each range expands into bookable one-hour starts, and any working day may be omitted entirely.
- A package may start on any Monday–Saturday date in the trainer's time zone. It runs for 21 consecutive calendar days from that date and never resets to Monday.
- The 21 days are three anchored seven-day windows (days 0–6, 7–13, and 14–20). They contain three Sundays and 18 possible Monday–Saturday dates.
- A customer selects one start on 3–6 distinct Monday–Saturday weekdays. The server repeats the same weekday and local time once in each seven-day window.
- All 9–18 slots are claimed atomically for a common ten-minute checkout window.
- The total is `session_price_paise × selected_days × 3`; clients never submit a price.
- The complete integer-paise amount is paid upfront.
- Only a verified capture activates every booking, the trainer-client engagement, training sessions, notifications, and private conversation.
- A paid slot is never removed by a later trainer availability edit.

## API sequence

1. `GET /api/v1/catalog/trainers/:id/recurring-options?start_date=YYYY-MM-DD`
2. `POST /api/v1/package-enrollments/quote`
3. `POST /api/v1/package-enrollments` with `Idempotency-Key`
4. `POST /api/v1/payments/orders` with `Idempotency-Key`
5. Complete the provider flow. Locally, use `POST /api/v1/payments/orders/:id/sandbox-capture`.
6. Read the confirmed schedule with `GET /api/v1/package-enrollments`.

The recurring-options response includes every published Monday–Saturday option and the status of its three concrete dates. If any occurrence is booked, held, unavailable, or in the past, the option stays visible but cannot be selected.

The package-creation replay returns the original response even though its slots are no longer open. Reusing either a package or payment idempotency key with a different payload/target is rejected.

## Trainer operations

`PUT /api/v1/availability/weekly` replaces the weekly schedule using optimistic `version` and an idempotency key. Future open inventory is retired, new matching inventory is generated for eight weeks, and held/booked slots are preserved.

Paid customers appear in `GET /api/v1/trainer/clients`. The payment transaction also creates their shared conversation.

## Mutual timing changes

Either participant may propose an open one-hour slot through `POST /api/v1/bookings/:bookingId/schedule-changes`. The replacement is held for 24 hours while the current booking stays intact. Only the other participant may accept or reject it. Acceptance swaps slots atomically; rejection/expiry releases the proposed slot.

## Local demo accounts

All use `GymBroDemo#2026` with `IDENTITY_PROVIDER=fake`:

- Customer: `demo.customer@example.invalid`
- Trainer: `aisha.trainer@example.invalid`
- Administrator: `demo.admin@example.invalid` (OTP `123456` locally)

Fake credentials and sandbox capture are rejected or disabled in production.
