#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

pnpm validate
pnpm generate
pnpm check-generated
pnpm typecheck

rm -rf dist
pnpm exec tsc \
  --declaration \
  --emitDeclarationOnly \
  --strict \
  --noUncheckedIndexedAccess \
  --skipLibCheck \
  --module NodeNext \
  --moduleResolution NodeNext \
  --target ES2022 \
  --rootDir types/typescript \
  --outDir dist \
  types/typescript/index.ts

test -f dist/index.d.ts
test -f dist/openapi/index.d.ts
test -f dist/asyncapi/index.d.ts
test -f dist/json-schema/index.d.ts
printf 'Built declaration-only contract package in %s/dist.\n' "$ROOT_DIR"
