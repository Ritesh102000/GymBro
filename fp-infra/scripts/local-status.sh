#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="$ROOT_DIR/docker/local/docker-compose.yml"
ENV_FILE="$ROOT_DIR/docker/local/.env"
REQUIRED_SERVICES=(postgres redis minio mailpit localstack)

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps

running="$(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps --status running --services)"
for service in "${REQUIRED_SERVICES[@]}"; do
  if ! grep -qx "$service" <<<"$running"; then
    printf 'Required dependency is not running: %s\n' "$service" >&2
    exit 1
  fi

  container_id="$(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" ps -q "$service")"
  health="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$container_id")"
  if [ "$health" != "healthy" ]; then
    printf 'Required dependency is not healthy: %s (%s)\n' "$service" "$health" >&2
    exit 1
  fi
done

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T localstack \
  awslocal sqs get-queue-url \
  --region "${AWS_REGION:-ap-south-1}" \
  --queue-name "${MEDIA_QUEUE_NAME:-fp-media-jobs}" >/dev/null
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" exec -T localstack \
  awslocal sqs get-queue-url \
  --region "${AWS_REGION:-ap-south-1}" \
  --queue-name "${MEDIA_DLQ_NAME:-fp-media-jobs-dlq}" >/dev/null

printf 'All required local dependencies are healthy.\n'
