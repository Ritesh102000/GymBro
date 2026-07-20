# GymBro Contracts

`fp-contracts` is the contract-first source of truth for GymBro OpenAPI, AsyncAPI, JSON Schema, and generated TypeScript types. It contains no application runtime, credentials, or provider integration.

## Toolchain baseline

- Node.js `24.18.x` LTS
- pnpm `11.15.1`
- OpenAPI 3.1 validation through Redocly CLI
- AsyncAPI 3 validation through the official parser and model generation through Modelina
- JSON Schema 2020-12 compilation through Ajv
- OpenAPI TypeScript and JSON Schema to TypeScript generation

All package versions are pinned in `package.json` and `pnpm-lock.yaml`. Node 24 is selected because it is an LTS release supported by the selected tools; do not use the local Node 25 line because it is end-of-life.

`pnpm-workspace.yaml` is also the dependency install-script allowlist. Runtime setup is allowed only for `esbuild` and `protobufjs`; telemetry and destructive transitive post-install hooks are denied.

## Layout

```text
openapi/                 top-level OpenAPI documents and reusable components
asyncapi/                top-level AsyncAPI documents
schemas/json/            shared JSON Schemas
codegen/                 deterministic TypeScript generators
scripts/                 validation and generation entry points
types/typescript/        committed generated output; never hand-edit
dist/                     generated declaration-only package output; not committed
```

The `_fixtures` directories contain tooling-only minimal valid documents. Until a real top-level contract exists, generation uses the matching fixture to prove the complete pipeline. A real contract at the directory root automatically replaces that fixture as the generation input. Tooling fixtures are not product APIs or events.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm validate
pnpm generate
pnpm check-generated
pnpm test
pnpm bundle
pnpm docs:build
pnpm build
pnpm test:package
```

Equivalent Make targets are available: `make install`, `make lint`, `make validate`, `make generate`, `make check-generated`, and `make test`.

`pnpm generate` replaces only `types/typescript/` using a temporary directory. `pnpm check-generated` generates into another temporary directory and fails if the committed output differs. This makes generation deterministic without relying on Git state.

## Contract placement rules

- Put complete OpenAPI documents directly under `openapi/`; reusable fragments may live in subdirectories such as `openapi/components/`.
- Put complete AsyncAPI documents directly under `asyncapi/`.
- Put shared JSON Schemas anywhere under `schemas/json/`, excluding `_fixtures` for production contract inputs.
- Use lowercase kebab-case filenames and stable schema titles.
- Generated files under `types/typescript/` are outputs and must never be edited manually.
- Contract examples must contain synthetic values only—no credentials, access tokens, real PII, health information, chat content, or payment data.
- Breaking changes require an explicit version and migration plan in later contract-governance steps.

## Adding a contract

1. Add or update the source schema.
2. Run `pnpm lint` and `pnpm validate`.
3. Run `pnpm generate`.
4. Run `pnpm check-generated` and `pnpm test`.
5. Commit the source and generated output together.

Phase 1 conventions and foundation operations are implemented here. Marketplace, communication, training, media, and fully typed AI capability payloads remain deferred to their contract-first phases.

## Published Phase 1 surface

- `openapi/backend-api.yaml` defines `/api/v1` conventions plus identity, current-user, consent, export/deletion, trainer application, and admin trainer-verification operations.
- `openapi/ai-gateway.yaml` defines the private internal boundary and all eight `/v1/ai` capability paths. It contains no public or end-user authentication scheme.
- `asyncapi/events.yaml` defines the initial identity, trainer verification, and privacy tombstone facts with at-least-once delivery and `event_id` deduplication.

The generated package is declaration-only. Import with `import type` from `@gymbro/contracts`, `@gymbro/contracts/openapi`, `@gymbro/contracts/asyncapi`, or `@gymbro/contracts/json-schema`. Local linking is supported for development, while `pnpm test:package` proves the packed tarball in an isolated consumer.

Compatibility policy is documented in `CHANGELOG.md`. Source contracts and generated declarations must be released together.

## References

- [Node.js release status](https://nodejs.org/en/about/previous-releases)
- [OpenAPI TypeScript Node API](https://openapi-ts.dev/node)
- [AsyncAPI validation](https://www.asyncapi.com/docs/guides/validate)
- [AsyncAPI Modelina](https://www.asyncapi.com/tools/modelina)
