# Build Instructions

BMAD agent: Dev

## What you need
- Node.js 20.19 or newer (22 is best, see `.nvmrc`), npm and `make`
- Docker with Compose v2, only to run the whole system in containers

No database server and no `.env` file are needed to build or test.

## Build

```bash
make install   # npm ci in api/, web/ and e2e/, and Chromium for the browser tests
make build     # api to api/dist, web to web/dist
```

`docs/api/openapi.yaml` is exported from the code with `npm run openapi:export` in `api/`. A test fails when it is out of date.

## Containers

```bash
docker compose up --build
```

| Service | What happens at the start |
|---|---|
| `db` | PostgreSQL 17 with a health check |
| `api` | Applies the migrations, loads the demo data into an empty database, then serves on port 3000 |
| `web` | nginx serves the screens on port 8080 and forwards `/api/` to the API |

## If something goes wrong
- **A port is taken:** set `API_HOST_PORT` or `WEB_HOST_PORT`.
- **The demo dates look old:** the demo data is made for the day it is loaded. Run `docker compose down -v`, which deletes the local database, and start again.
