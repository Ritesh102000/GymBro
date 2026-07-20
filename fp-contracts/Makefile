PNPM ?= pnpm

.PHONY: install lint validate generate check-generated typecheck test clean

install:
	$(PNPM) install --frozen-lockfile

lint:
	$(PNPM) lint

validate:
	$(PNPM) validate

generate:
	$(PNPM) generate

check-generated:
	$(PNPM) check-generated

typecheck:
	$(PNPM) typecheck

test:
	$(PNPM) test

clean:
	rm -rf node_modules types/typescript
