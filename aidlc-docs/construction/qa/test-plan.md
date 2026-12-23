# Test plan

BMAD agent: Dev

This plan says how we check Boipara Books before the hand-in: what we test, on what, in which order, and when we are done. The brief behind it is short: an open order must never stay with someone who is away.

## What we test

| Level | What it checks | Where it is | How to run |
|---|---|---|---|
| Unit and property-based tests | Pure rules: working days, late days, stages, leave balance, the choice of a colleague, roster overlap, report totals, money | `api/tests/unit/` | `make test` |
| API tests | Every endpoint with the real database rules, once per acceptance criterion and more for edge cases | `api/tests/api/` | `make test` |
| Component tests | Screens, forms, messages and labels | `web/src/` | `make test` |
| Browser tests | The two stories of the brief, sign-in, phone width and keyboard | `e2e/tests/` | `make test` |
| Manual test cases | Each story on the running app, by hand | `test-cases.md` | By hand |
| Exploratory and role testing | What the scripts do not think of, and every role against every screen | `exploratory-and-roles.md` | By hand |
| Simultaneous requests | Two people acting at the same moment, on a real PostgreSQL | `exploratory-and-roles.md`, session 1 | By script |
| User acceptance | The shop's own scenarios, in the owner's words | `uat.md` | With the owner's role |

`qa-checkpoints.md` stays the full list: 165 checkpoints, one per acceptance criterion, each with its automated test. The manual test cases cover the same criteria the way a person meets them.

## What we do not test

Hiring, payroll and the other areas that the PRD leaves out. Load beyond a shop with ten employees. Browsers other than current Chrome, Firefox and Safari.

## Test environment

| Item | Value |
|---|---|
| App | A fresh clone of `main`, started with `docker compose up --build` |
| Screens and API document | <http://localhost:8080> and <http://localhost:3000/api/docs> |
| Data | The demo data. Load it again with `docker compose down -v`, then `docker compose up`; this deletes the local database |
| People | The demo accounts in the README, one browser window per role |
| Devices | Laptop at 1366 px, phone at 360 px |
| Time | Dhaka time; the demo data is made for the day it is loaded |

## Order of work

1. `make install`, `make lint` and `make test` on a fresh clone.
2. Manual test cases, part by part, each part on fresh demo data.
3. Role testing, then the exploratory sessions.
4. Fix what we found. Each fix gets a test that fails without it, and an entry in `bugs.md`.
5. Repeat the failed cases, then run `make test` once more.
6. User acceptance, then the sign-off in `qa-signoff.md`.

## Severity

| Severity | Meaning | Before the hand-in |
|---|---|---|
| Critical | An order is lost or stays with someone away, data is lost, or someone sees what they must not | Must be fixed |
| High | A story of the brief cannot be finished | Must be fixed |
| Medium | A story works only with a detour, or a wrong message appears | Fixed, or accepted by the team with a reason |
| Low | Wording, layout or a rare case without harm | Fixed when time allows, otherwise listed |

## When we are done

- `make lint` shows 0 errors and 0 warnings, and `make test` passes on a fresh clone.
- Coverage is at least 80% for the API and 65% for the screens.
- Every manual case and every acceptance scenario has a result.
- No critical or high bug is open, and every open bug is listed with a reason.

## Risks we look at first

| Risk | Why | Checked by |
|---|---|---|
| A move goes to the wrong person | It is the reason for the project | TC-601 to TC-613 |
| Two people act at the same moment | The database tests use one connection | Exploratory session 1 |
| Friday, Saturday and midnight | Late days, leave days and months depend on Dhaka dates | TC-203, TC-304, TC-401 |
| Bangla text breaks in search or print | Names and letters are often in Bangla | TC-102, TC-207, TC-409 |
| Someone reads a colleague's record | Right role, wrong record must answer 404 | Role testing |
