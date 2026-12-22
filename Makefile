# On a fresh clone: make install, then make test. No database, Docker or .env is needed: the API tests use
# PostgreSQL in memory (PGlite) and the browser tests start their own servers.

REDOCLY := REDOCLY_TELEMETRY=off npx --yes @redocly/cli@2.88.0

.PHONY: install test test-api test-web test-e2e lint build dev up

install:
	cd api && npm ci
	cd web && npm ci
	cd e2e && npm ci && npx playwright install chromium

test: test-api test-web test-e2e

test-api:
	cd api && npm test

test-web:
	cd web && npm test

test-e2e:
	cd e2e && npm test

lint:
	cd api && npm run lint
	cd web && npm run lint
	cd e2e && npm run lint
	$(REDOCLY) lint docs/api/openapi.yaml
	@if command -v hadolint >/dev/null; then hadolint api/Dockerfile web/Dockerfile; else echo "hadolint is not installed: skipped, CI runs it"; fi
	@if command -v yamllint >/dev/null; then yamllint -s docker-compose.yml .yamllint.yml .github; else echo "yamllint is not installed: skipped, CI runs it"; fi

build:
	cd api && npm run build
	cd web && npm run build

# The API with demo data in memory on port 3000 and the screens on http://localhost:5173
dev:
	@trap 'kill 0' EXIT; (cd api && npm run start:demo) & (cd web && npm run dev) & wait

# The whole system with PostgreSQL in Docker: screens on http://localhost:8080, API on http://localhost:3000
up:
	docker compose up --build
