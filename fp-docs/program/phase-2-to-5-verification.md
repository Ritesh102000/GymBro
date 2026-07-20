# Phase 2–5 implementation and verification

## Implemented product surfaces

- `fp-web`: responsive Next.js marketplace and customer/trainer dashboard surface.
- `fp-mobile`: primary Expo application for both iOS and Android, including live trainer-catalog
  discovery with an offline preview, customer and trainer navigation, secure token storage,
  private media upload, and push-device registration.
- `fp-backend`: marketplace, UTC availability, slot holds, bookings, sandbox payments with a
  balanced integer-paise ledger, sessions, realtime chat, workout-plan versions, assignments,
  exercise/workout logs, progress measurements, reviews, private media and device endpoints.
- `fp-ai-gateway`: internal-only, PII-redacting advisory assistance, insights and summaries. The
  OpenAI key may exist only here. CI uses a fake provider and makes no billable provider call.
- `fp-media-worker`: SQS/S3-compatible quarantine worker with checksum/MIME/pixel validation,
  EXIF removal, OCR/contact and QR detection, private normalized variants, and safe promotion.
- `fp-contracts`: backend/AI OpenAPI, AsyncAPI media events, and generated TypeScript/JSON schema
  contracts covering the implemented boundaries.

AI moderation is intentionally deferred. There is no AI text/image moderation endpoint. The
deterministic chat contact policy and media OCR/contact/QR quarantine checks remain enabled.

## Start local dependencies

```bash
cd fp-infra
./scripts/local-up.sh
./scripts/local-status.sh
```

Only the five project dependencies should run: PostgreSQL, Redis, LocalStack, MinIO, and Mailpit.

## Prepare and run the backend

```bash
cd fp-backend
cp -n .env.docker.example .env.docker
docker run --rm --network fp-dependencies \
  -v "$PWD":/workspace -w /workspace \
  --env-file .env.docker node:24-bookworm \
  sh -lc 'corepack enable && corepack prepare pnpm@11.15.1 --activate && pnpm db:migrate && pnpm db:seed'
docker compose up --build api worker websocket
```

Verify liveness and the public trainer catalog:

```bash
curl -fsS http://127.0.0.1:3000/healthz
curl -fsS 'http://127.0.0.1:3000/api/v1/catalog/trainers?limit=3'
```

Quality suite:

```bash
docker run --rm --network fp-dependencies \
  -v "$PWD":/workspace -w /workspace \
  -e DATABASE_URL='postgresql://fp:local-postgres-only@postgres:5432/fp?schema=public' \
  -e REDIS_URL='redis://:local-redis-only@redis:6379/0' \
  -e JWT_SECRET='local-jwt-secret-at-least-32-characters' \
  node:24-bookworm sh -lc \
  'corepack enable && corepack prepare pnpm@11.15.1 --activate && pnpm lint && pnpm typecheck && pnpm test:unit && pnpm build'
```

## Run and verify web

```bash
cd fp-web
cp -n .env.example .env.local
docker run --rm -it -p 3004:3004 -v "$PWD":/workspace -w /workspace \
  node:24-bookworm sh -lc \
  'corepack enable && corepack prepare pnpm@11.15.1 --activate && pnpm install --frozen-lockfile && pnpm dev'
```

Open `http://127.0.0.1:3004`. Verify discovery, trainer details, booking, workouts, progress,
messages, trainer dashboard, login/register, and responsive mobile-width navigation.

Run the complete web gate with `pnpm check` in the same Node container.

## Run iOS and Android

Install Xcode/iOS Simulator for iOS and Android Studio/emulator for Android. The same `fp-mobile`
source builds both products.

```bash
cd fp-mobile
cp -n .env.example .env
corepack enable
corepack prepare pnpm@11.15.1 --activate
pnpm install --frozen-lockfile
pnpm ios
pnpm android
```

API addresses differ by target:

- iOS Simulator: `EXPO_PUBLIC_API_URL=http://127.0.0.1:3000/api/v1`
- Android Emulator: `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api/v1`
- Physical device: use the development Mac's LAN IP, for example
  `EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api/v1`

Before a device build, run:

```bash
pnpm typecheck
pnpm doctor
npx expo config --type public
```

Use a real EAS project ID before testing push notifications on a physical device. The checked-in
all-zero ID intentionally disables token registration in local/simulator builds.

## Verify AI gateway without an API key

```bash
cd fp-ai-gateway
uv sync --frozen
make check
make eval
uv run uvicorn app.main:app --port 8000
curl -fsS http://127.0.0.1:8000/healthz
```

The default `AI_PROVIDER=fake` is deterministic and makes no OpenAI request. A production secret
is injected only into this service. Scan the other repositories before release:

```bash
rg -n 'OPENAI_API_KEY|api\.openai\.com' fp-backend fp-web fp-mobile fp-media-worker
```

The expected result is no direct OpenAI credential or endpoint usage.

## Verify media worker

```bash
cd fp-media-worker
uv sync --frozen
make check
docker build -t fp-media-worker:local .
```

An upload is not deliverable while `requested`, `uploaded`, `scanning`, `rejected`, or
`quarantined`. Only a `ready` record with a private published object can receive a short-lived,
authorized delivery URL. Original objects and bucket credentials are never returned as public
media.

## Contract gate

```bash
cd fp-contracts
docker run --rm -v "$PWD":/workspace -w /workspace node:24-bookworm sh -lc \
  'corepack enable && corepack prepare pnpm@11.15.1 --activate && pnpm test && pnpm bundle'
```

Phase 6 remains required for production EKS deployment, GitOps promotion, provider payment/video
integration, production push delivery, security/load testing, observability alerts, and release
signing. Passing this guide proves a development implementation, not production launch approval.
