# Contributing

Use Node 24 and the pinned pnpm version. Keep changes inside one domain module and its tests unless an accepted architecture decision requires a cross-cutting change.

Before opening a change, run:

```bash
pnpm install --frozen-lockfile
pnpm db:generate
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm test:e2e
pnpm build
pnpm contracts:check
pnpm security:secrets
```

Schema changes require a forward migration, a migration-from-zero check, and rollback/retention analysis. Never alter an applied migration. Contract changes begin in `fp-contracts`, then its packed artifact is updated here.
