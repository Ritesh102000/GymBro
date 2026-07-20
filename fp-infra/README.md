# GymBro Infrastructure

`fp-infra` owns local shared dependencies and, in later phases, AWS Terraform, Helm, ArgoCD, and observability configuration. Phase 1 contains dependencies only—no application service is embedded in this Compose project.

## Start and stop

```bash
make validate
make up
make status
make down
```

Normal `down` preserves all named volumes. The first `up` copies safe local-only values from `docker/local/.env.example` to the ignored `docker/local/.env` file.

Destructive reset is deliberately gated:

```bash
FP_CONFIRM_RESET=destroy-local-data make reset
```

See `docs/runbooks/local-development.md` for ports, health checks, queue/bucket inspection, troubleshooting, and instructions for sibling repositories.
