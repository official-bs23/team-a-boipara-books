# Components

BMAD agent: Architect

## API modules (`api/src/`)

| Module | Unit | Purpose | Responsibilities | Interface |
|---|---|---|---|---|
| common | core | Shared building blocks | Dhaka clock, working days, taka, NFC text, ids, errors, validation, paging, request id, redacted logs | Functions and providers used by every module |
| database | core | Data access | Full schema, migrations, connection (PostgreSQL or PGlite), `inTransaction`, seed data | `Db`, `Tx`, `inTransaction(fn)` |
| auth | core | Sign-in | Passwords, access and refresh tokens, sign-in limit, guards, caller context | `/auth/*`, `/me`, `@Roles()`, `@Caller()` |
| employees | core | People and settings | Employees, roles, training flag, yearly days, deactivation, open orders cap | `/employees`, `/settings`, `SettingsService.openOrdersCap(tx)` |
| reassignment | core | Who holds an open order | Presence, choosing a colleague, moving orders, waiting orders, owner history | `onLeaveApproved`, `onCheckIn`, `OwnershipService`, `PresenceService`, `/enquiries/unowned` |
| audit | core | History of key changes | Append-only events | `AuditService.record(tx, event)` |
| customers | crm | Customers | Customers, contacts, history view, Bangla search | `/customers` |
| enquiries | crm | Enquiries and follow-ups | Stages, lost reasons, lists, follow-ups, late list, change of owner by hand, history view | `/enquiries`, `/follow-ups` |
| reports | crm | Monthly report | Won, lost and open per salesperson | `/reports/enquiries` |
| notifications | core (sending), crm (reading) | In-app notices | Write a notice in the caller's transaction; list, count, mark one or all read | `NotificationsService.notify(tx, notice)`, `/notifications` |
| leave | hr | Leave | Requests, balance, approve, refuse, cancel | `/leave-requests`, `/leave-balances` |
| attendance | hr | Attendance | Check-in, check-out, missing check-outs | `/attendance` |
| roster | hr | Roster | Shifts, weekly view, removal on leave, who is at the stall | `/roster`, `/roster-entries`, `RosterService.removeForLeave`, `StallService.pickOwner` |

`common` and `database` are shared code, not business modules; with `health` and the OpenAPI export they make up the skeleton.

## Web areas (`web/src/`)

| Area | Purpose |
|---|---|
| `app/` | Routing, layout, menu per role, sign-in state, language switch |
| `ui/` | Shared components: Button, Field, Select, Table (cards on a phone), Badge, Charts, Dialog, Notice, EmptyState, Pager |
| `lib/` | Typed API client, Dhaka date and taka formatting, English and Bangla labels |
| `features/today/` | The first page of each role, with the sales charts for those who may read the report |
| `features/customers/`, `features/enquiries/`, `features/reports/` | CRM screens |
| `features/leave/`, `features/attendance/`, `features/roster/`, `features/employees/` | HR screens |

## Browser tests (`e2e/tests/`)

One file per flow: January story, waiting order, book fair story, a salesperson's day, access, phone and keyboard.
