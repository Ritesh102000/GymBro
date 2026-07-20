#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/docker/local/docker-compose.yml"
ENV_FILE="$ROOT_DIR/docker/local/.env"

if [ ! -f "$ENV_FILE" ]; then
  cp "$ROOT_DIR/docker/local/.env.example" "$ENV_FILE"
  printf 'Created %s from safe local defaults.\n' "$ENV_FILE"
fi

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --wait \
  postgres redis minio mailpit localstack
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T localstack \
  sh /etc/localstack/init/ready.d/10-create-media-queues.sh
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" --profile init run --rm minio-init

"$ROOT_DIR/scripts/local-status.sh"
