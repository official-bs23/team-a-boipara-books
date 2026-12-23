# Integration Test Instructions

BMAD agent: Dev

## Through the API

```bash
cd api && npm run test:api
```

Each file starts the whole API with a real PostgreSQL in memory (PGlite), the real migrations and a fixed clock, and sends HTTP requests with real tokens. `joined-stories.api.spec.ts` follows orders through all units: a school order from the call to the sale while its salesperson is away, an order that waits overnight, and two leave approvals at once.

## In a browser

```bash
cd e2e && npm test
```

Playwright starts the API with demo data and the built screens, and works through them as each role.

## With Postman

With the API running, the collection in `docs/api/postman/` calls every endpoint from top to bottom and checks each answer. `docs/api/postman/README.md` explains how.

## Requests at the same moment

PGlite has one connection, so it cannot show two transactions waiting for each other. Changes to locks are therefore also tried on a PostgreSQL server, with many requests sent at once: leave approvals, a check-in with an approval, a cancel with a refusal, a deactivation with a leave request, and enquiries at the stall with one place left under the cap. The results must be right, and the server log must show no deadlock.
