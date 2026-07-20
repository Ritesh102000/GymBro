#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TEMP_DIR="$(mktemp -d "${TMPDIR:-/tmp}/fp-contracts-consumer.XXXXXX")"

cleanup() {
  rm -rf "$TEMP_DIR"
}
trap cleanup EXIT

cd "$ROOT_DIR"
PACKAGE_FILE="$(pnpm pack --pack-destination "$TEMP_DIR" --silent | tail -n 1)"

cat > "$TEMP_DIR/package.json" <<'EOF'
{
  "name": "fp-contracts-consumer-check",
  "version": "0.0.0",
  "private": true,
  "type": "module"
}
EOF

cat > "$TEMP_DIR/index.ts" <<'EOF'
import type * as Contracts from "@gymbro/contracts";
import type * as AsyncApiContracts from "@gymbro/contracts/asyncapi";
import type * as JsonSchemaContracts from "@gymbro/contracts/json-schema";
import type * as OpenApiContracts from "@gymbro/contracts/openapi";

type Health = OpenApiContracts.BackendApi.components["schemas"]["HealthResponse"];
type User = Contracts.JsonSchema.User.User;
type Event = AsyncApiContracts.Events.UserRegisteredEvent;
type ErrorResponse = JsonSchemaContracts.Error.ErrorResponse;

const health: Health = {
  service: "consumer-check",
  status: "ok",
  time: "2026-07-20T10:30:00Z",
};

declare const user: User;
declare const event: Event;
declare const error: ErrorResponse;
void [health, user, event, error];
EOF

cd "$TEMP_DIR"
pnpm add --save-dev --ignore-workspace-root-check "$PACKAGE_FILE" typescript@5.9.3 >/dev/null
pnpm exec tsc \
  --noEmit \
  --strict \
  --skipLibCheck \
  --module NodeNext \
  --moduleResolution NodeNext \
  --target ES2022 \
  index.ts

printf 'Packed and typechecked %s in a disposable consumer.\n' "$PACKAGE_FILE"
