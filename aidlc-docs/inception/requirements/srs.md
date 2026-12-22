# Software Requirements Specification (SRS)

BMAD agent: Architect

## Purpose and scope

This SRS specifies Boipara Desk, the CRM and HR system for Boipara Books (HR and CRM module, project-1): a REST API with a PostgreSQL database, web screens for four roles, and browser tests. It refines `requirements.md`, the BRD and the PRD into testable software requirements, records every choice the brief leaves open with its reason, and holds the traceability chain from business need to test. Hiring, performance reviews, payroll, half-day leave, monthly hours reports, point of sale, stock, the online shop and accounting are out of scope.

## System overview

| Part | Folder | Stack | Role |
|---|---|---|---|
| API | `api/` | TypeScript, NestJS 11, Drizzle ORM, PostgreSQL 17 | REST API under `/api/v1`, business rules, transactions, Swagger UI at `/api/docs` |
| Web | `web/` | TypeScript, React, Vite | Screens for owner, manager, salesperson and staff; served by nginx in Docker |
| Browser tests | `e2e/` | Playwright | Main flows in a real browser; its config starts the API and the web app |

| API module | Responsibility | Unit (owner) |
|---|---|---|
| common | Clock (Asia/Dhaka), working days, money (৳), errors, validation, paging, logging, transactions | core (Sazzad) |
| auth | Sign-in, tokens, password hashing, role guard, record-scope checks | core (Sazzad) |
| employees | Employees, roles, school-trained flag, yearly balances, settings (open orders cap) | core (Sazzad) |
| reassignment | Choosing a colleague, moving open enquiries, waiting enquiries, owner history | core (Sazzad) |
| customers | Customers, contacts, history, search | crm (Sefat) |
| enquiries | Enquiries, stages, lost reasons, owners, follow-ups, late list | crm (Sefat) |
| reports | Monthly enquiry report | crm (Sefat) |
| notifications | In-app notices, unread count | crm (Sefat) |
| leave | Leave requests, approval, refusal, cancel, balances | hr (Mostafiz) |
| attendance | Check-in, check-out, missing check-outs | hr (Mostafiz) |
| roster | Roster entries, weekly view, overlap and leave checks, book fair routing | hr (Mostafiz) |
| audit | Append-only history of key changes | core (Sazzad) |

## Functional requirements

Base path `/api/v1`. "Now" and "today" always come from the injectable Dhaka clock.

### Customers and enquiries

| ID | Requirement | Refines |
|---|---|---|
| SRS-F01 | `POST /customers` takes `name` (1 to 120 characters, English or Bangla), `type` (`school`, `shop`, `person`), `phone` (Bangladeshi mobile or landline), optional `email`, `address`, `contact_person`. | FR-1.1 |
| SRS-F02 | `GET /customers/{id}` returns the customer with `enquiries[]` (stage, value, owner) and `contacts[]` (`kind`: call, visit, email, book_fair; `note`; `by`; `at`), newest first. `POST /customers/{id}/contacts` adds a contact. | FR-1.2 |
| SRS-F03 | `GET /customers?q=&type=&page=&page_size=` matches `q` against name and phone, case-insensitive, after Unicode NFC normalisation, so Bangla text matches. | FR-1.3, NFR-7 |
| SRS-F04 | `POST /enquiries` takes `customer_id`, `title`, `estimated_value` (whole taka, 0 or more), `source` (`shop`, `phone`, `online`, `book_fair`), `first_follow_up_on` (a working date, today or later; not accepted when `source = book_fair`, where the system sets it). The owner is the signed-in salesperson, unless `source = book_fair` (SRS-F20). Stage starts at `new`; one pending follow-up is created in the same transaction. | FR-2.1, FR-3.1 |
| SRS-F05 | A pure function `nextStage(current, target, input)` allows only `new → quotation`, `quotation → won`, `new → lost`, `quotation → lost`; any other answers 409 `INVALID_STAGE_CHANGE`. `quotation` needs the stored or sent `estimated_value` to be above 0 (else 422 naming `estimated_value`), and a sent value is saved; `lost` needs `lost_reason` in (`price`, `bought_elsewhere`, `no_response`, `not_available`, `other`) and `lost_note` when `other` (else 422 naming the field). | FR-2.2 to FR-2.4 |
| SRS-F06 | `PATCH /enquiries/{id}/stage` applies SRS-F05; won or lost closes the pending follow-up (`status = closed`) and sets `closed_at`. | FR-2.2, FR-3.3 |
| SRS-F07 | `GET /enquiries?stage=&owner_id=&customer_id=&source=&sort=&page=&page_size=` with `sort` in `next_follow_up`, `created_at` (prefix `-` for descending). A salesperson sees only their own; `owner_id` is accepted only from manager and owner. | FR-2.5, NFR-2 |
| SRS-F08 | Database: a partial unique index allows at most one `pending` follow-up per enquiry; a check constraint requires `owner_id` or `waiting = true` on every open enquiry. | FR-3.1 |
| SRS-F09 | `POST /follow-ups/{id}/complete` takes `outcome` (1 to 1,000 characters) and, while the enquiry is open, `next_follow_up_on` (a working date after today); it closes the follow-up and creates the next in one transaction. Missing `next_follow_up_on` on an open enquiry answers 422 naming it; a weekend date answers 422 `NOT_A_WORKING_DAY`. | FR-3.2 |
| SRS-F10 | A pure function `workingDaysLate(dueOn, today)` counts working days after `dueOn` up to and including `today`, skipping Friday and Saturday. `GET /follow-ups/late` (manager, owner) lists pending follow-ups with `workingDaysLate ≥ 2`, oldest first, paged. | FR-3.4 |
| SRS-F11 | `isEligibleOwner(employee, customer, today)`: active, role `salesperson`, not on approved leave today, and `trained_for_schools` if `customer.type = school`. `PATCH /enquiries/{id}/owner` (manager, owner) takes `owner_id`; an ineligible one answers 409 `OWNER_NOT_ELIGIBLE`; it writes owner history with reason `manual`, gives the pending follow-up to the new owner with the same due date and sends an `order_moved` notice. It also accepts a waiting enquiry. The cap is not applied. | FR-3.5 to FR-3.7 |
| SRS-F12 | `GET /reports/enquiries?month=YYYY-MM` (default: current Dhaka month) returns per salesperson and a `team` row: `won_count`, `won_value`, `lost_count`, `lost_by_reason{}`, `open_count`. Won and lost use `closed_at` within the Dhaka month boundaries; open counts enquiries open at the month's end, or now for the current month. Closed enquiries belong to their `owner_id` at closing; open ones at a past month's end to the owner that `enquiry_owner_history` gives for that moment. The manager gets a row when holding any, and enquiries with no owner go to an `unowned` row, so rows add up to `team`. A salesperson gets only their own row. | FR-4.1, FR-4.2 |

### Employees, leave, attendance and roster

| ID | Requirement | Refines |
|---|---|---|
| SRS-F13 | `POST /employees` (owner) takes `name`, `department`, `role`, `email` (unique, case-insensitive), `password` (at least 10 characters), `trained_for_schools` (salesperson only), `yearly_leave_days` (0 to 40, default 20). `PATCH /employees/{id}` edits; `POST /employees/{id}/deactivate` sets `active = false` and revokes refresh tokens. Deactivating, or changing the role of, a salesperson who owns open enquiries answers 409 `HAS_OPEN_ENQUIRIES`. | FR-5.1, FR-5.2 |
| SRS-F14 | A pure function `countWorkingDays(start, end)` counts dates from `start` to `end` inclusive, skipping Friday and Saturday. | FR-6.1, BR-1 |
| SRS-F15 | `POST /leave-requests` takes `start_on`, `end_on`, `reason`. Refused with 422 when `end_on < start_on` (`end_on`), `start_on` is before today (`start_on`), the dates cross a calendar year (`end_on`), the range has no working day (`end_on`), or `days > balance − approved − pending` (`LEAVE_EXCEEDS_BALANCE`); with 409 `LEAVE_OVERLAP` when it overlaps the person's own pending or approved leave. | FR-6.1, FR-6.2 |
| SRS-F16 | `POST /leave-requests/{id}/approve` and `/refuse` (`note` optional): approver is the manager for salespeople and staff, the owner for the manager; anyone else with the right role answers 404, the requester approving their own answers 403 `SELF_APPROVAL`. Approving after `end_on` answers 409 `LEAVE_ENDED`. Approve re-checks the balance and deletes the person's roster entries on the leave days in the same transaction, returning them as `removed_shifts[]` and recording them in `audit_events`; on a salesperson it calls `reassignment.onLeaveApproved(tx, leave)` inside the same transaction. | FR-6.3, FR-6.7, FR-9.1 |
| SRS-F17 | `POST /leave-requests/{id}/cancel` by the requester or approver, on `pending` or on `approved` while today ≤ `end_on`; sets `cancelled` and `days_taken` (working days of the leave before today; 0 if it has not started), writes history; never moves enquiries back. `GET /leave-balances/{employee_id}?year=` returns `entitled`, `approved_days`, `pending_days`, `remaining`, where approved days are the `days` of approved requests plus the `days_taken` of cancelled ones. | FR-6.4, FR-6.5, FR-12.1 |
| SRS-F18 | `POST /attendance/check-in` creates the Dhaka day's row; a second one answers 409 `ALREADY_CHECKED_IN`; on a day of approved leave answers 409 `ON_LEAVE`. It calls `reassignment.onCheckIn(tx, attendance)` in the same transaction. `POST /attendance/check-out` without a check-in answers 409 `NOT_CHECKED_IN`. `isCheckedInNow(employee, now)` is a row for today's Dhaka date with no `check_out_at`. `GET /attendance/missing-check-outs` (manager, owner) lists past days with no check-out. | FR-7.1 to FR-7.3 |
| SRS-F19 | `POST /roster-entries` (manager, owner) takes `employee_id`, `date`, `start_time`, `end_time` (30-minute steps, `start < end`), `place` (`shop`, `book_fair_stall`). An exclusion constraint on (`employee_id`, time range) refuses overlaps with 409 `ROSTER_OVERLAP`; a date in the person's approved leave answers 409 `ON_LEAVE`. `GET /roster?week=YYYY-MM-DD` requires a Sunday (else 422 naming `week`) and returns Sunday to Saturday; staff and salespeople get only their own rows. `DELETE /roster-entries/{id}` removes one. A shift covers `[start, end)`. | FR-8.1 to FR-8.4 |

### Reassignment and the book fair

| ID | Requirement | Refines |
|---|---|---|
| SRS-F20 | `POST /enquiries` with `source = book_fair` picks the owner with `pickStallOwner(candidates, customer)`: salespeople with a `book_fair_stall` roster entry covering now, checked in, eligible (SRS-F11) and below the cap; fewest open enquiries, tie by earliest check-in. None: the enquiry is created waiting (`owner_id` null, `waiting = true`) and the owner gets a notice. The first follow-up is due `nextWorkingDay(today)`. Owner history reason `book_fair`. | FR-10.1 to FR-10.3 |
| SRS-F21 | `reassignment.onLeaveApproved(tx, leave)` locks the open enquiries of the person on leave and the candidate salespeople (`SELECT … FOR UPDATE`, in id order), then for each open enquiry, ordered by pending follow-up due date then id: chooses with the pure `pickColleague(candidates, customer, cap)`; if a candidate is chosen, sets the owner, closes the old pending follow-up with status `moved`, creates a pending follow-up due `nextWorkingDay(today)` for the colleague, writes owner history (reason `leave_approved`) and a notice; recounts open enquiries after each move. | FR-9.1 to FR-9.5 |
| SRS-F22 | `pickColleague` returns: the eligible, checked-in candidate below the cap with the fewest open enquiries (tie: earliest check-in today, then lowest id); or `manager` if eligible checked-in candidates exist but all are at the cap; or `wait` if no eligible candidate is checked in, or if the manager would take it but is on approved leave today. On `manager` the enquiry goes to the active manager with history reason `cap_reached`; on `wait` it becomes waiting (its pending follow-up stays pending with no owner until it moves) and the owner gets one notice per approval listing the waiting enquiries. | FR-9.2 to FR-9.4, FR-11.1 |
| SRS-F23 | `reassignment.onCheckIn(tx, attendance)`: if the person is an eligible salesperson, waiting enquiries they are eligible for (school only if trained) move to them, oldest first, up to the cap, each with a follow-up due the next working day, a notice and owner history (reason `check_in`). Before that, at a check-in by any employee, open enquiries whose owner is on approved leave today become waiting (owner history reason `owner_on_leave`, one notice to the shop owner). | FR-11.2, FR-11.3 |
| SRS-F24 | `GET /enquiries/unowned` (manager, owner) lists waiting enquiries, oldest first. | FR-11.1 |
| SRS-F25 | `enquiry_owner_history` is append-only (a trigger refuses UPDATE and DELETE). `GET /enquiries/{id}/history` returns owner changes and stage changes with who, when and reason, newest first. | FR-12.2, FR-13.4 |

### Notices, history and screens

| ID | Requirement | Refines |
|---|---|---|
| SRS-F26 | `notifications` rows: `kind` (`order_moved`, `book_fair_enquiry`, `orders_waiting`, `leave_decided`, `leave_requested`), `recipient_id`, `payload`, `read_at`. `GET /notifications` (own, paged, newest first), `GET /notifications/unread-count`, `POST /notifications/{id}/read`. Notices are written in the transaction of the event. | FR-13.1 |
| SRS-F27 | `audit_events` (append-only) records stage changes, owner changes, leave decisions and cancels, roster changes, employee changes and settings changes with actor, time, entity and before/after values (no personal data beyond ids). | FR-13.4 |
| SRS-F28 | `GET /settings` and `PATCH /settings` (owner) hold `open_orders_cap` (1 to 100, default 15). | FR-9.2, Decision D-1 |
| SRS-F29 | Web screens per role, listed in the application design; print views for the monthly report and the leave approval letter use Noto Sans Bengali; a language switch shows the main labels in Bangla. | FR-4.3, FR-6.6, FR-13.3 |

## Non-functional requirements

| ID | Requirement | Refines |
|---|---|---|
| SRS-N01 | Error body (RFC 9457 `application/problem+json`): `{ type, title, status, code, message, errors: [{ field, code, message }], request_id }`. No stack trace, path or version is returned. | NFR-1 |
| SRS-N02 | Status codes: 200, 201, 204; 401 no or bad token; 403 wrong role; 404 not found or not the user's record or team; 409 business conflict; 422 validation; 429 too many failed sign-ins; 500 unexpected, with a request id only. | NFR-1, NFR-2 |
| SRS-N03 | Lists: `page` (default 1), `page_size` (default 20, max 100); body `{ data, meta: { page, page_size, total, total_pages } }`. | FR-13.2 |
| SRS-N04 | `timestamptz` in UTC; business dates as `date` judged with one injectable `Clock` in Asia/Dhaka, so tests fix "now". JSON times are ISO 8601 with offset `+06:00`. | NFR-3 |
| SRS-N05 | Money: `integer` whole taka in the database and code; JSON amounts as integers with `currency: "BDT"`; screens format with `Intl.NumberFormat('en-IN')` as ৳ 1,20,000. | NFR-4 |
| SRS-N06 | Reassignment, the event that triggers it, its follow-ups, notices and history are one transaction; a failure rolls back all of it. Concurrent approvals and check-ins lock rows in a fixed order to avoid deadlocks and cap overruns. | NFR-5 |
| SRS-N07 | pino JSON logs with request id; `password`, `token`, `authorization`, `email`, `phone`, names and notes are redacted. | NFR-6 |
| SRS-N08 | Text NFC-normalised on save; UTF-8 everywhere; search case-insensitive in English and Bangla. | NFR-7 |
| SRS-N09 | Screens: labelled inputs, visible focus, keyboard reachable actions, usable at 360 px, 44 px targets, WCAG AA contrast, one design system. | NFR-8 |
| SRS-N10 | `make install` installs every part and the Playwright browser; `make test` runs unit, API, web and browser tests with coverage (API ≥ 80%, web ≥ 65%) on in-process PostgreSQL (PGlite), with no Docker and no `.env`; `docker compose up` starts db, api and web with health checks, migrations and seed data, with defaults for every setting. | NFR-9 |
| SRS-N11 | ESLint with `--max-warnings 0` and complexity ≤ 15, no disabled rules; Stylelint; hadolint; yamllint; Redocly lint; jscpd < 5%; TypeScript strict; `npm audit` with no high or critical finding; lock files committed. | NFR-10 |
| SRS-N12 | GitHub Actions `ci.yml` runs `make lint` and `make test` on every push, on Node 20 and 22. | NFR-11 |

## Interfaces

**REST API `/api/v1`** (bearer token unless marked public). The OpenAPI file is `docs/api/openapi.yaml`; Swagger UI is served at `/api/docs`; the Postman collection and its local, staging and production environments are in `docs/api/postman/`.

| Area | Endpoints | Roles |
|---|---|---|
| Auth | `POST /auth/login` (public), `POST /auth/refresh` (public), `POST /auth/logout`, `GET /me` | all |
| Employees | `GET /employees`, `POST /employees`, `PATCH /employees/{id}`, `POST /employees/{id}/deactivate` | owner (manager reads) |
| Settings | `GET /settings`, `PATCH /settings` | owner |
| Customers | `GET /customers`, `POST /customers`, `GET /customers/{id}`, `PATCH /customers/{id}`, `POST /customers/{id}/contacts` | salesperson, manager, owner |
| Enquiries | `GET /enquiries`, `POST /enquiries`, `GET /enquiries/{id}`, `PATCH /enquiries/{id}/stage`, `PATCH /enquiries/{id}/owner`, `GET /enquiries/{id}/history`, `GET /enquiries/unowned` | salesperson (own), manager, owner |
| Follow-ups | `GET /follow-ups?due=today`, `POST /follow-ups/{id}/complete`, `GET /follow-ups/late` | salesperson (own), manager, owner |
| Reports | `GET /reports/enquiries?month=` | manager, owner, salesperson (own row) |
| Leave | `POST /leave-requests`, `GET /leave-requests`, `GET /leave-requests/{id}`, `POST /leave-requests/{id}/approve`, `POST /leave-requests/{id}/refuse`, `POST /leave-requests/{id}/cancel`, `GET /leave-balances/{employee_id}` | all (own), manager, owner |
| Attendance | `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /attendance?date=`, `GET /attendance/missing-check-outs` | all (own), manager, owner |
| Roster | `GET /roster?week=`, `POST /roster-entries`, `DELETE /roster-entries/{id}` | all (own view), manager, owner (edit) |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/{id}/read` | all (own) |
| Health | `GET /health` (public) | none |

The brief's key endpoints are all kept with the same paths. Added endpoints (refuse, check-out, history, unowned, settings, notices) are needed by the answered questions.

## Data requirements

| Table | Key columns | Notes |
|---|---|---|
| employees | id, name, department, role, email, password_hash, trained_for_schools, yearly_leave_days, active | email unique (lower) |
| refresh_tokens | id, employee_id, token_hash, expires_at, revoked_at | rotating tokens |
| settings | key, value | `open_orders_cap` |
| customers | id, name, type, phone, email, address, contact_person | name NFC-normalised |
| contacts | id, customer_id, kind, note, by_id, at | customer history |
| enquiries | id, customer_id, title, estimated_value, source, stage, owner_id, waiting, lost_reason, lost_note, closed_at, created_by, created_at | open needs owner or waiting |
| enquiry_owner_history | id, enquiry_id, from_owner_id, to_owner_id, reason, actor_id, at | append-only |
| follow_ups | id, enquiry_id, owner_id (null while waiting), due_on, status (pending, done, moved, closed), outcome, completed_at | one pending per enquiry |
| leave_requests | id, employee_id, start_on, end_on, days, days_taken, reason, status (pending, approved, refused, cancelled), decided_by, decided_at, note | no overlap per person (pending, approved) |
| attendance | id, employee_id, work_date, check_in_at, check_out_at | unique (employee_id, work_date) |
| roster_entries | id, employee_id, work_date, starts_at, ends_at, place, created_by | exclusion constraint on overlap |
| notifications | id, recipient_id, kind, payload, read_at, created_at | |
| audit_events | id, actor_id, entity, entity_id, action, before, after, at | append-only |

The brief's main tables are all kept. Added: `refresh_tokens` (sign-in), `settings` (the cap), `contacts` (customer history of contacts), `audit_events` (history of key changes). Yearly balances are a column on `employees` because there is one leave type.

## Security and access control

- Passwords hashed with argon2id; JWT access tokens of 15 minutes and rotating refresh tokens of 7 days, stored hashed; login failures answer 401 with one generic message; after 5 failed sign-ins for one email within 15 minutes, further tries answer 429 until the 15 minutes pass.
- Every route has a role guard (wrong role: 403) and a record-scope check in the service (not the user's or team's record: 404).
- Security headers (helmet), CORS limited to the web origin, request size limits, validation pipes that strip unknown fields.
- No secret in the repository: `.env.example` lists every setting with fake values; compose has safe defaults for local use only.

| Action | owner | manager | salesperson | staff |
|---|---|---|---|---|
| Manage employees and settings | yes | 403 | 403 | 403 |
| Customers: read and edit | yes | yes | yes; the history shows the title, stage, value and owner of colleagues' enquiries, but opening one answers 404 | 403 |
| Enquiries: create, change stage, complete follow-up | yes | yes | own (others 404) | 403 |
| Change owner by hand, late list, unowned list | yes | yes | 403 | 403 |
| Monthly report | all rows | all rows | own row | 403 |
| Request and cancel own leave | yes | yes | yes | yes |
| Approve or refuse leave | manager's | salespeople and staff (own: 403) | 403 | 403 |
| Check in and out | yes | yes | yes | yes |
| Roster: create and remove | yes | yes | 403 | 403 |
| Roster: view | all | all | own | own |
| Notices | own | own | own | own |

## Decisions ("You decide"): choice and reason

| ID | Decision | Reason |
|---|---|---|
| D-1 | **Open orders cap: 15 open enquiries per person**, a setting the owner can change. When every eligible colleague is at the cap, the next order goes to the manager. | With 2 salespeople and term-time school orders, 15 open enquiries is about a week of follow-ups for one person. Above that, a covering colleague would let follow-ups slip, which is the failure the brief describes; the manager can then share the work. Kept as a setting because term time and the book fair change the load. |
| D-2 | An "open order" is an enquiry in the new or quotation stage. | The brief uses "order" and "enquiry" for the same thing: the January order was an enquiry never won. |
| D-3 | Orders move when the leave is approved, not when it starts. | The January school was lost while nobody knew; moving at approval gives the colleague time before the leave starts. |
| D-4 | Tie-break: fewest open enquiries, then earliest check-in today, then lowest id. | Makes the choice deterministic and testable; the earliest arrival has the most of the day left. |
| D-5 | A follow-up is late when 2 or more working days have passed since its due date. | Matches "two working days late" with Friday and Saturday not counted. |
| D-6 | "Checked in now" means checked in today and not checked out. | A forgotten check-out yesterday must not make someone eligible today. |
| D-7 | One leave type (annual), 20 working days per calendar year by default; public holidays out of scope. | The brief names one yearly balance; holidays are not in the brief, and only Friday and Saturday are named as non-working. |
| D-8 | A shift covers its start time but not its end time; weeks run Sunday to Saturday. | Back-to-back shifts never overlap; the Bangladeshi working week starts on Sunday. |
| D-9 | A school enquiry moves (by leave, check-in, book fair or by hand) only to a trained salesperson; the creator owns the enquiry they create. | Follows the brief's rule for every move without blocking a salesperson from recording a school's call. |
| D-10 | Wrong role 403; right role but not your record or team 404; no sign-in 401. | Follows the common rule that anyone else's record answers 404, while a wrong action still says it is forbidden. |
| D-11 | Money in whole taka. | Book prices and orders are in whole taka; integers avoid rounding errors. |
| D-12 | Demo seed adds a third salesperson. | With only two, the trained-for-schools rule cannot be shown in the demo. |
| D-13 | At each check-in, enquiries still held by someone on approved leave today become waiting and then move like any waiting order. | Moving only at approval leaves a gap: leave approved a week ahead lets the salesperson take new orders that nobody would hold during the leave, which is the January failure again. Using the check-in keeps to the brief's two events, with no scheduled job. |
| D-14 | A waiting enquiry keeps its pending follow-up, without an owner. | The late list then shows a waiting order that nobody has picked up. |
| D-15 | The manager may hold orders that pass the cap, school orders included, without the training flag; at a check-in or at the stall, orders above the cap keep waiting. | The brief sends them to the manager "instead"; the manager shares them out by hand, and the training rule applies to that move. |
| D-16 | Approving leave removes the person's shifts on those days. | The brief says a roster entry never overlaps approved leave. Refusing the approval would hold up the leave for a shift the manager can refill. |
| D-17 | A salesperson with open enquiries cannot be deactivated or change role. | Otherwise orders stay with someone who has left. |

## Database choice and reason

**PostgreSQL 17.** The key rule needs real transactions with row locks (`SELECT … FOR UPDATE`) so that leave approval or check-in and every move, follow-up, notice and history row commit together. PostgreSQL also gives an exclusion constraint (with `btree_gist`) that refuses overlapping roster entries in the database itself, partial unique indexes for "one pending follow-up per enquiry" and "one check-in per day", check constraints for "an open enquiry has an owner or is waiting", triggers that make history append-only, and full UTF-8 for Bangla text. Tests run on PGlite, the same PostgreSQL compiled to WebAssembly, so a fresh clone needs no database server and no Docker.

## Traceability

The chain runs business need → feature → requirement → SRS → story → acceptance criterion → test. Story and acceptance criterion ids are added at the user stories stage, and test names at code generation, in this table.

| Business need | Feature | Requirement | SRS |
|---|---|---|---|
| BG-1 No order left with someone away | F-10, F-12, F-13 | FR-9, FR-11, FR-12 | SRS-F16, F21 to F25 |
| BG-2 School orders only to trained staff | F-2, F-10, F-11 | FR-3.5, FR-5.1, FR-9.2, FR-10.1 | SRS-F11, F13, F20, F22, F23 |
| BG-3 Every enquiry owned and followed up | F-4, F-5, F-11 | FR-2, FR-3, FR-10 | SRS-F04 to F11, F20 |
| BG-4 Monthly results per salesperson | F-6 | FR-4 | SRS-F12, F29 |
| BG-5 Leave, attendance, roster in one place | F-7, F-8, F-9 | FR-6, FR-7, FR-8 | SRS-F14 to F19 |
| BG-6 Every change traceable | F-13 | FR-12.2, FR-13.4 | SRS-F25, F27 |
| Customer history | F-3 | FR-1 | SRS-F01 to F03 |
| Sign-in and roles | F-1, F-2 | FR-5 | SRS-F13, security table |
| Notices and languages | F-14, F-15 | FR-13 | SRS-F26, F29 |
