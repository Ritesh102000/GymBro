#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/docker/local/docker-compose.yml"
ENV_FILE="$ROOT_DIR/docker/local/.env"

if [ "${FP_CONFIRM_RESET:-}" != "destroy-local-data" ]; then
  printf 'Refusing destructive reset. Re-run with FP_CONFIRM_RESET=destroy-local-data.\n' >&2
  exit 2
fi

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" down --volumes --remove-orphans
printf 'Local containers and fp-* named volumes were deleted.\n'
