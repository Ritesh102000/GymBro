#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

PATTERN='(sk-(proj-)?[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|OPENAI_API_KEY=[^[:space:]]+)'

if git grep -nEI "$PATTERN" -- ':!pnpm-lock.yaml'; then
  printf 'Potential committed secret detected.\n' >&2
  exit 1
fi

printf 'No committed secret patterns detected.\n'
