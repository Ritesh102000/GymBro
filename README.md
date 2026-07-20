# GymBro

GymBro is a mobile-first fitness trainer marketplace for iOS, Android, and the web. Customers discover verified trainers, buy recurring three-week coaching packages upfront, communicate privately after payment, follow workout plans, and record progress. Trainers publish Monday–Saturday availability, manage clients and schedule changes, and operate through dedicated trainer dashboards. Administrators handle verification and platform oversight.

The backend is a NestJS modular monolith backed by PostgreSQL, Prisma, Redis, and BullMQ. The iOS and Android clients use React Native with Expo; the responsive web client uses Next.js. Cross-repository HTTP and event interfaces are defined in OpenAPI, AsyncAPI, and JSON Schema. Local dependencies are Docker-first, while production architecture targets AWS EKS, Helm, Terraform, and ArgoCD.

## Workspace

| Directory | Responsibility |
|---|---|
| `fp-mobile` | Primary iOS and Android customer/trainer application |
| `fp-web` | Responsive customer/trainer experience and admin surface |
| `fp-backend` | API, worker, WebSocket, cron, marketplace, payments, communication, and training domains |
| `fp-contracts` | OpenAPI, AsyncAPI, JSON Schema, and generated TypeScript contracts |
| `fp-infra` | Local Docker infrastructure and deployment foundations |
| `fp-ai-gateway` | Isolated AI integration boundary with PII redaction |
| `fp-media-worker` | Media validation, thumbnail generation, and OCR processing |
| `fp-docs` | Architecture decisions, product flows, security, privacy, and verification records |

## Recurring coaching rules

- Packages start on any Monday–Saturday date and span exactly three consecutive seven-day windows.
- Sunday is always rest, leaving 18 possible Monday–Saturday dates inside the 21-day package.
- Customers select one one-hour time on 3–6 distinct weekdays; the same schedule repeats in every window for 9–18 sessions.
- Booked and held occurrences stay visible but cannot be selected.
- All package sessions are protected atomically against trainer and customer overlap and are paid upfront in integer paise.

See [plan.md](./plan.md), the [implementation guide](./step-by-step-implementation-guide.md), and [implementation status](./IMPLEMENTATION-STATUS.md) for architecture, delivery steps, and current coverage.
