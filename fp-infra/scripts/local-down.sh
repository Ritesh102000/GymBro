#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/docker/local/docker-compose.yml"
ENV_FILE="$ROOT_DIR/docker/local/.env"

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" down --remove-orphans
printf 'Local dependency containers stopped; named volumes were preserved.\n'
