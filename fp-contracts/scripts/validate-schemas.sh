#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

validate_openapi() {
  local count=0
  while IFS= read -r file; do
    [ -n "$file" ] || continue
    count=$((count + 1))
    pnpm exec redocly lint "$file"
  done < <(
    {
      find openapi -maxdepth 1 -type f \( -name '*.yaml' -o -name '*.yml' -o -name '*.json' \)
      find openapi/_fixtures -maxdepth 1 -type f \( -name '*.yaml' -o -name '*.yml' -o -name '*.json' \)
    } | LC_ALL=C sort
  )
  printf 'Validated %d OpenAPI document(s).\n' "$count"
}

validate_asyncapi() {
  local count=0
  while IFS= read -r file; do
    [ -n "$file" ] || continue
    count=$((count + 1))
    pnpm exec tsx codegen/asyncapi.config.ts --validate "$file"
  done < <(
    {
      find asyncapi -maxdepth 1 -type f \( -name '*.yaml' -o -name '*.yml' -o -name '*.json' \)
      find asyncapi/_fixtures -maxdepth 1 -type f \( -name '*.yaml' -o -name '*.yml' -o -name '*.json' \)
    } | LC_ALL=C sort
  )
  printf 'Validated %d AsyncAPI document(s).\n' "$count"
}

validate_json_schema() {
  pnpm exec tsx scripts/validate-json-schemas.ts
}

validate_openapi
validate_asyncapi
validate_json_schema
