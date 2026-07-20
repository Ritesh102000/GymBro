# Contributing

Contract changes are reviewed before consumer implementation. Keep examples synthetic and PII-free, preserve `/api/v1` and `/v1/ai` boundaries, and do not add provider credentials or implementation-only data.

Before opening a change:

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm test:package
pnpm scan:secrets
```

Commit source schemas and generated output together. Describe compatibility, rollout order, migration, and rollback for every breaking semantic change.
