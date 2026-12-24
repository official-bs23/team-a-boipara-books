# Boipara Books

Boipara Books is the CRM and HR system of a bookshop in Dhaka with the same name. Salespeople record customers, enquiries and follow-ups. The manager plans the roster and decides leave. The owner sees who is at work and what was won or lost each month.

One rule ties the two halves together: **an open order is never left with someone who is away.** When leave is approved, the person's open orders move at once to a colleague who is in the shop. School orders go only to someone trained for school accounts. If nobody can take an order, it waits, the owner is told, and it moves at the next check-in. An enquiry from the book fair goes to the person at the stall.

| Folder | What it holds |
|---|---|
| `api/` | REST API: NestJS, TypeScript, Drizzle, PostgreSQL |
| `web/` | Screens in English and Bangla: React, TypeScript, Vite |
| `e2e/` | Browser tests: Playwright |
| `docs/api/` | OpenAPI file, and the Postman files in `postman/` |
| `aidlc-docs/` | Requirements, stories, design, plans, QA and deployment plan |
| `presentation/` | Slides, and our workflow in 3D: open `boipara-books-3d.html` in a browser |

## Setup

You need Node.js 20.19 or newer (22 is best) and `make`. Docker is needed only for `docker compose up`. No `.env` file is needed: every setting has a local value. To change one, copy `.env.example` to `.env`.

```bash
make install
```

## Usage

With Docker, everything starts with one command, including PostgreSQL and the demo data:

```bash
docker compose up --build
```

Open the screens at <http://localhost:8080> and the API documentation at <http://localhost:3000/api/docs>. If port 3000 or 8080 is taken, set `API_HOST_PORT` or `WEB_HOST_PORT`.

To try the API in Postman, import the collection and the environments for local, staging and production from [`docs/api/postman/`](docs/api/postman/README.md).

The demo data is made for the day it is loaded. To load it again for today, run `docker compose down -v` first; this deletes the local database.

Without Docker, `make dev` runs the API with demo data in memory and the screens at <http://localhost:5173>.

Every demo person signs in with the password `demo-password-1`. All of them are invented.

| Email | Role |
|---|---|
| `farhana@boipara.test` | Shop owner |
| `kamal@boipara.test` | Manager |
| `nusrat@boipara.test` | Salesperson who has asked for leave and holds a school order |
| `rahim@boipara.test` | Salesperson trained for school accounts, at the book fair stall today |
| `tanvir@boipara.test` | Salesperson |
| `shirin@boipara.test` | Staff, cash counter |

Each of them has orders, shifts, leave or notices to look at from the first sign-in. Nusrat and Shirin have not checked in yet today, so you can try that yourself; when Nusrat checks in, the order that waits for an owner moves to Nusrat.

## Test

```bash
make test
make lint
```

`make test` runs the API tests on PostgreSQL in memory, the component tests of the screens and the browser tests, and prints the coverage. It needs no database and no Docker. `make lint` checks the code, styles, HTML, API document and copy-paste, and also the Dockerfiles and YAML when hadolint and yamllint are installed. After changing an endpoint, run `npm run openapi:export` in `api/` and commit `docs/api/openapi.yaml`; a test fails if you forget.
