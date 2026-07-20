# Local Development Dependencies

## Services

| Service | Host endpoint | Container endpoint | Persistent volume |
|---|---|---|---|
| PostgreSQL 16 | `127.0.0.1:5432` | `postgres:5432` | `fp-postgres-data` |
| Redis 7 | `127.0.0.1:6379` | `redis:6379` | `fp-redis-data` |
| MinIO API | `http://127.0.0.1:9000` | `http://minio:9000` | `fp-minio-data` |
| MinIO console | `http://127.0.0.1:9001` | `http://minio:9001` | same |
| Mailpit SMTP/UI | `127.0.0.1:1025`, `http://127.0.0.1:8025` | `mailpit:1025/8025` | `fp-mailpit-data` |
| LocalStack SQS | `http://127.0.0.1:4566` | `http://localstack:4566` | `fp-localstack-data` |

Credentials in `.env.example` are intentionally local-only and must never be reused in a shared or production environment. Production secrets come from AWS Secrets Manager through External Secrets Operator.

## Resources created idempotently

- PostgreSQL databases: `fp`, `fp_test`, and disposable migration database `fp_shadow`, all with `pgcrypto`.
- Private, versioned MinIO buckets: `fp-quarantine` and `fp-published`.
- SQS Standard queues: `fp-media-jobs` and `fp-media-jobs-dlq`.
- The media queue uses a 120-second visibility timeout, long polling, four-day retention, and redrives after three receives. The DLQ retains messages for 14 days.

## Sibling repositories

Application containers join the external Docker network named `fp-dependencies`. From a host process, use the `127.0.0.1` endpoints. From a container, use service DNS names and container ports; never use `localhost` to reach another container.

Example host configuration:

```text
DATABASE_URL=postgresql://fp:local-postgres-only@127.0.0.1:5432/fp?schema=public
TEST_DATABASE_URL=postgresql://fp:local-postgres-only@127.0.0.1:5432/fp_test?schema=public
SHADOW_DATABASE_URL=postgresql://fp:local-postgres-only@127.0.0.1:5432/fp_shadow?schema=public
REDIS_URL=redis://:local-redis-only@127.0.0.1:6379/0
S3_ENDPOINT=http://127.0.0.1:9000
SQS_ENDPOINT=http://127.0.0.1:4566
```

## Verification

```bash
make validate
make lint-shell
make up
make status
docker compose --env-file docker/local/.env -f docker/local/docker-compose.yml exec postgres pg_isready -U fp -d fp
docker compose --env-file docker/local/.env -f docker/local/docker-compose.yml exec redis redis-cli -a local-redis-only ping
docker compose --env-file docker/local/.env -f docker/local/docker-compose.yml exec localstack awslocal sqs list-queues --region ap-south-1
make down
```

Run `make up` and `make down` twice to prove idempotency. A normal stop must leave the named volumes present.

## Troubleshooting

- If `make status` reports an unhealthy container, inspect `docker compose ... logs <service>`.
- If a port is occupied, change only the host-side port in `docker/local/.env`.
- Initialization scripts run idempotently. For a truly empty environment, use the gated reset and then start again.
- If Docker is unavailable, start Docker Desktop before running validation or lifecycle commands.
