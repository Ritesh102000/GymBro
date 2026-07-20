COMPOSE_FILE := docker/local/docker-compose.yml
ENV_FILE := docker/local/.env

.PHONY: validate up status down reset lint-shell shellcheck

validate:
	docker compose --env-file docker/local/.env.example -f $(COMPOSE_FILE) config --quiet

up:
	./scripts/local-up.sh

status:
	./scripts/local-status.sh

down:
	./scripts/local-down.sh

reset:
	./scripts/local-reset.sh

lint-shell:
	bash -n scripts/*.sh
	sh -n docker/local/init/minio/*.sh docker/local/init/sqs/*.sh

shellcheck:
	docker run --rm -v "$(CURDIR):$(CURDIR):ro" koalaman/shellcheck:v0.10.0 \
		$(CURDIR)/scripts/*.sh $(CURDIR)/docker/local/init/minio/*.sh $(CURDIR)/docker/local/init/sqs/*.sh
