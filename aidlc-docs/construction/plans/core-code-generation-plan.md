# Code Generation Plan: core

This plan is the single source of truth for generating the core unit (Sazzad). Application code goes in `api/`, `web/`, `e2e/`, `docs/api/` and root build files, never in `aidlc-docs/`. Tick each box in the same commit as the work.

## Unit context

- **Stories:** C1, C2, C3, F1, F2, F3, F4, F6, G1, G2, G5.
- **Depends on:** nothing for Part 1. Part 2 tests need leave and attendance (hr) and enquiries (crm); until they are merged, the tests insert rows directly.
- **Gives to others:** the contracts in `unit-of-work-dependency.md`.
- **Tables owned:** the whole schema; writes to `employees`, `refresh_tokens`, `settings`, `enquiry_owner_history`, `audit_events`.
- **Stack:** Node 22 (also works on 20); NestJS 11, TypeScript strict, Drizzle, `pg`, PGlite, argon2, pino, Jest, Supertest, fast-check.
- **Conventions:** the ten rules AD-1 to AD-10 in `application-design.md`; test names exactly as in `stories.md`; small commits typed feat, fix, refactor, docs, test or chore, under the member's own account, with no AI co-author.

## Part 1: the skeleton (before the other units start)

- [x] Step 1: Root and API structure: `Makefile` (install, test, lint, build, up), `.env.example`, `.nvmrc`, `package.json` and lock file, strict TypeScript, ESLint (0 warnings, complexity 15), Prettier, Jest with an 80% limit, jscpd, configuration with defaults
- [x] Step 2: Common code: clock, working days, Dhaka month range, taka, NFC text, ids, `AppError` and the problem+json filter, validation, paging, request id, redacted logs; unit and property-based tests (G1, G2)
- [x] Step 3: Database: Drizzle schema of 13 tables with every check, index, exclusion constraint and history trigger from `data-model.md`; first migration; PostgreSQL and PGlite connection; `inTransaction`; tests that the database refuses each broken rule
- [x] Step 4: Audit and `NotificationsService.notify` (G5)
- [x] Step 5: Sign-in: login, refresh rotation in a cookie, logout, me, argon2id, sign-in limit, sign-in guard, `@Roles()`, `@Caller()` (C1)
- [x] Step 6: Employees and settings, finished with tests and OpenAPI examples as the module to copy (C2, C3)
- [x] Step 7: `PresenceService`, `OwnershipService` with tests; `ReassignmentService` and `StallService` returning empty results; empty modules for crm and hr registered in the app
- [x] Step 8: Test helpers: app on PGlite with a fixed clock, sign-in per role, row builders
- [x] Step 9: Seed data for both demo stories: the owner, the manager, 3 salespeople, 3 cashiers, 2 store staff, 5 customers, enquiries, leave, this week's roster; all invented, dates relative to the seed day
- [x] Step 10: OpenAPI: Swagger UI at `/api/docs`, export to `docs/api/openapi.yaml`, a test that the file matches the code, Redocly clean
- [x] Step 11: Web shell: Vite, React, TypeScript, ESLint, Stylelint, Vitest with a 65% limit; design tokens, fonts, `ui/` components, API client, sign-in, menu per role, language switch, a Today page and the Employees page as the screen to copy
- [x] Step 12: Browser test shell: Playwright starts the API and the web app; one sign-in test
- [x] Step 13: Docker: a Dockerfile and `.dockerignore` for api and web, `docker-compose.yml` with health checks and defaults; CI in `.github/workflows/ci.yml` on Node 20 and 22; hadolint and yamllint clean
- [x] Step 14: Check on a fresh clone with no `.env`: `make install`, `make test`, `make lint`; `npm audit` clean; no secrets in the history

## Part 2: orders never left behind (while the other units build)

- [x] Step 15: `colleague.rules.ts`: eligibility, fewest open orders, tie-break, cap, manager, wait; unit and property-based tests (F2)
- [x] Step 16: `onLeaveApproved` with locks, follow-ups, notices and history; rollback test (F1, F2)
- [x] Step 17: Waiting orders and `GET /enquiries/unowned`, with `ReassignmentModule` registered before the enquiries module so the path is not read as an id (F3)
- [x] Step 18: `onCheckIn`: orders held by someone on leave today, then waiting orders up to the cap (F4)
- [x] Step 19a: Deactivating an employee removes their coming shifts and cancels their pending leave, once hr is merged (C2, D-25)
- [x] Step 19: Joined tests over HTTP with the real leave, attendance, roster and enquiries modules, including two approvals at once (F1 to F4, F6)

## Part 3: hand-in

- [x] Step 20: README (150+ words: setup, usage, test, seeded users, where the API docs and Postman files are) and SUBMISSION.md
- [x] Step 21: Code summary in `aidlc-docs/construction/core/code/code-summary.md`; build and test documents; slides PDF in `presentation/`
- [ ] Step 22: Final check on a fresh clone and with `docker compose up`; both demo stories by hand
