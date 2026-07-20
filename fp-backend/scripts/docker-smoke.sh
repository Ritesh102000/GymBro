#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f .env.docker ]; then
  cp .env.docker.example .env.docker
fi

docker compose up -d --wait

for port in 3000 3001 3002 3003; do
  curl --fail --silent --show-error "http://127.0.0.1:${port}/healthz" >/dev/null
  curl --fail --silent --show-error "http://127.0.0.1:${port}/readyz" >/dev/null
  curl --fail --silent --show-error "http://127.0.0.1:${port}/metrics" | grep -q 'fp_process_cpu'
done

for service in api worker websocket cron; do
  user="$(docker inspect --format '{{.Config.User}}' "fp-backend-local-${service}-1")"
  if [ -z "$user" ] || [ "$user" = "0" ] || [ "$user" = "root" ]; then
    printf 'Service %s is not configured as non-root.\n' "$service" >&2
    exit 1
  fi
done

printf 'All backend images are ready, expose metrics, and run as non-root.\n'
