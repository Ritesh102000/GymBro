# fp-web

Responsive GymBro marketplace and operations app built with Next.js. The primary
consumer experience remains iOS/Android, while this application provides the
complete web experience and trainer/admin workspace.

## Run

```bash
cp .env.example .env.local
pnpm install --frozen-lockfile
pnpm dev --port 3004
```

The backend must be available at `BACKEND_API_URL`. Authentication tokens are
kept in secure, HTTP-only cookies by the Next.js server boundary and are never
exposed to client JavaScript. No AI provider key belongs in this repository.

## Implemented role journeys

- Customer: live trainer discovery, 3–6-day weekly package builder, three-week
  quote, upfront sandbox payment, paid schedule, chat, and timing proposals.
- Trainer: weekday/hour availability editor, regenerated one-hour inventory,
  paid client list, package activity, chat, and timing responses.
- Administrator: MFA-gated trainer review queue and audited approve/reject
  decisions.

Local demo accounts are shown on the login page. They use
`GymBroDemo#2026`; the local admin OTP is `123456`.
