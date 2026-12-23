# Software Requirements Specification (SRS)

BMAD agent: Architect

## Purpose and scope

This SRS specifies Boipara Books, the CRM and HR system of the bookshop with the same name (HR and CRM module, project-1): a REST API with a PostgreSQL database, web screens for four roles, and browser tests. It refines `requirements.md`, the BRD and the PRD into testable software requirements, records every choice the brief leaves open with its reason, and holds the traceability chain from business need to test. Hiring, performance reviews, payroll, half-day leave, monthly hours reports, point of sale, stock, the online shop and accounting are out of scope.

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
| notifications | In-app notices, unread count | crm (Sefat); writing a notice is in the core skeleton |
| leave | Leave requests, approval, refusal, cancel, balances | hr (Mostafiz) |
| attendance | Check-in, check-out, missing check-outs | hr (Mostafiz) |
| roster | Roster entries, weekly view, overlap and leave checks, book fair routing | hr (Mostafiz) |
| audit | Append-only history of key changes | core (Sazzad) |

## Functional requirements

Base path `/api/v1`. "Now" and "today" always come from the injectable Dhaka clock.

### Customers and enquiries

| ID | Requirement | Refines |
|---|---|---|
| SRS-F01 | `POST /customers` takes `name` (1 to 120 characters, English or Bangla), `type` (`school`, `shop`, `person`), `phone` (Bangladeshi mobile or landline), optional `email` (at most 254 characters), `address` (300), `contact_person` (120). Changing `type` to `school` leaves the present owners of open enquiries in place (D-24). | FR-1.1 |
| SRS-F02 | `GET /customers/{id}` returns the customer with `enquiries[]` (stage, value, owner) and `contacts[]` (`kind`: call, visit, email, book_fair; `note`, 1 to 1,000 characters; `by`; `at`), newest first. `POST /customers/{id}/contacts` adds a contact. | FR-1.2 |
| SRS-F03 | `GET /customers?q=&type=&page=&page_size=` matches `q` against name and phone, case-insensitive, after Unicode NFC normalisation, so Bangla text matches. | FR-1.3, NFR-7 |
| SRS-F04 | `POST /enquiries` takes `customer_id`, `title` (1 to 200 characters), `estimated_value` (whole taka, 0 to 999,999,999), `source` (`shop`, `phone`, `online`, `book_fair`), `first_follow_up_on` (a working date, today or later; not accepted when `source = book_fair`, where the system sets it). For non-`book_fair` enquiries, a salesperson is the owner (sending `owner_id` answers 403); the manager or owner must send `owner_id` (missing answers 422 naming `owner_id`) naming an eligible salesperson under SRS-F11 (ineligible answers 409 `OWNER_NOT_ELIGIBLE`, cap not applied), who receives an `order_moved` notice and owner history reason `created`. Sending `owner_id` with `source = book_fair` answers 422 naming `owner_id` (SRS-F20). An unknown `customer_id` or `owner_id` answers 422 naming the field. The cap never refuses a new enquiry (D-23). Stage starts at `new`; one pending follow-up and the first owner history row (reason `created`, or `book_fair`) are written in the same transaction. | FR-2.1, FR-3.1 |
| SRS-F05 | A pure function `nextStage(current, target, input)` allows only `new → quotation`, `quotation → won`, `new → lost`, `quotation → lost`; any other answers 409 `INVALID_STAGE_CHANGE`. `quotation` needs the stored or sent `estimated_value` to be above 0 (else 422 naming `estimated_value`), and a sent value is saved; `lost` needs `lost_reason` in (`price`, `bought_elsewhere`, `no_response`, `not_available`, `other`) and `lost_note` (at most 500 characters) when `other` (else 422 naming the field). | FR-2.2 to FR-2.4 |
| SRS-F06 | `PATCH /enquiries/{id}/stage` applies SRS-F05; won or lost closes the pending follow-up (`status = closed`) and sets `closed_at`. The manager or the owner may close a waiting enquiry: `waiting` becomes false, `owner_id` stays null and the report counts it in the `unowned` row (D-22). | FR-2.2, FR-3.3 |
| SRS-F07 | `GET /enquiries?stage=&owner_id=&customer_id=&source=&sort=&page=&page_size=` with `sort` in `next_follow_up`, `created_at` (prefix `-` for descending). A salesperson sees only their own; `owner_id` is accepted only from manager and owner. | FR-2.5, NFR-2 |
| SRS-F08 | Database: a partial unique index allows at most one `pending` follow-up per enquiry; a check constraint requires `owner_id` or `waiting = true` on every open enquiry. | FR-3.1 |
| SRS-F09 | `POST /follow-ups/{id}/complete` takes `outcome` (1 to 1,000 characters) and, while the enquiry is open, `next_follow_up_on` (a working date after today); it closes the follow-up and creates the next in one transaction. Another salesperson's follow-up answers 404 first; a follow-up that is not `pending` (`done`, `moved` or `closed`) answers 409 `FOLLOW_UP_CLOSED`. Missing `next_follow_up_on` on an open enquiry answers 422 naming it; a weekend date answers 422 `NOT_A_WORKING_DAY`. | FR-3.2 |
| SRS-F10 | A pure function `workingDaysLate(dueOn, today)` counts working days after `dueOn` up to and including `today`, skipping Friday and Saturday. `GET /follow-ups/late` (manager, owner) lists pending follow-ups with `workingDaysLate ≥ 2`, oldest first, paged. `GET /follow-ups?due=today` lists pending follow-ups due today or earlier, oldest first, paged: a salesperson gets their own, the manager and the owner all. | FR-3.4 |
| SRS-F11 | `isEligibleOwner(employee, customer, today)`: active, role `salesperson`, not on approved leave today, and `trained_for_schools` if `customer.type = school`. `PATCH /enquiries/{id}/owner` (manager, owner) takes `owner_id`; a `won` or `lost` enquiry answers 409 `ENQUIRY_CLOSED`; an ineligible owner answers 409 `OWNER_NOT_ELIGIBLE`; it writes owner history with reason `manual`, gives the pending follow-up to the new owner with the same due date and sends an `order_moved` notice. It also accepts a waiting enquiry. The cap is not applied. | FR-3.5 to FR-3.7 |
| SRS-F12 | `GET /reports/enquiries?month=YYYY-MM` (default: current Dhaka month) returns per salesperson and a `team` row: `won_count`, `won_value`, `lost_count`, `lost_by_reason{}`, `open_count`. Won and lost use `closed_at` within the Dhaka month boundaries; open counts enquiries open at the month's end, or now for the current month. Closed enquiries belong to their `owner_id` at closing; open ones at a past month's end to the owner that `enquiry_owner_history` gives for that moment. The manager gets a row when holding any, and enquiries with no owner go to an `unowned` row, so rows add up to `team`. An inactive salesperson has a row only in a month with numbers. A month after the current one answers 422 naming `month`. A salesperson gets only their own row. | FR-4.1, FR-4.2 |

### Employees, leave, attendance and roster

| ID | Requirement | Refines |
|---|---|---|
| SRS-F13 | `POST /employees` (owner) takes `name`, `department`, `role`, `email` (unique, case-insensitive), `password` (at least 10 characters), `trained_for_schools` (salesperson only), `yearly_leave_days` (0 to 40, default 20). `PATCH /employees/{id}` edits; `POST /employees/{id}/deactivate` sets `active = false`, revokes refresh tokens, deletes the person's roster entries from today on and cancels their pending leave, all in one transaction with its history (D-25). Deactivating, or changing the role of, a salesperson who owns open enquiries answers 409 `HAS_OPEN_ENQUIRIES`; the owner deactivating their own account or changing their own role answers 409 `OWN_ACCOUNT`, so nobody locks the shop out. | FR-5.1, FR-5.2 |
| SRS-F14 | A pure function `countWorkingDays(start, end)` counts dates from `start` to `end` inclusive, skipping Friday and Saturday. | FR-6.1, BR-1 |
| SRS-F15 | `POST /leave-requests` takes `start_on`, `end_on`, `reason` (1 to 500 characters); the owner, whose leave nobody could approve, gets 403. Refused with 422 when `end_on < start_on` (`end_on`), `start_on` is before today (`start_on`), the dates cross a calendar year (`end_on`), the range has no working day (`end_on`), or `days > balance − approved − pending` (`LEAVE_EXCEEDS_BALANCE`), where the three are those of the calendar year of the leave; with 409 `LEAVE_OVERLAP` when it overlaps the person's own pending or approved leave. It sends a `leave_requested` notice to the active manager, or to the owner when the manager asks. `GET /leave-requests?status=&employee_id=&page=&page_size=` lists requests: salespeople and staff get only their own, the manager and the owner everyone's; `employee_id` is for the manager and the owner. | FR-6.1, FR-6.2 |
| SRS-F16 | `POST /leave-requests/{id}/approve` and `/refuse` (`note` optional, at most 500 characters): approver is the manager for salespeople and staff, the owner for everyone; anyone else with the right role answers 404, the requester approving their own answers 403 `SELF_APPROVAL`. Approving after `end_on` answers 409 `LEAVE_ENDED`; approving or refusing a request that is no longer pending answers 409 `LEAVE_DECIDED`. Approve checks the balance again, now against the approved days only, because the request itself is among the pending ones (`days > balance − approved` answers 422 `LEAVE_EXCEEDS_BALANCE`), and deletes the person's roster entries on the leave days in the same transaction, returning them as `removed_shifts[]` and recording them in `audit_events`; on a salesperson it calls `reassignment.onLeaveApproved(tx, leave)` inside the same transaction. | FR-6.3, FR-6.7, FR-9.1 |
| SRS-F17 | `POST /leave-requests/{id}/cancel` by the requester or an approver as in SRS-F16, on `pending` or on `approved` while today ≤ `end_on` (a refused or cancelled one answers 409 `LEAVE_DECIDED`); sets `cancelled` and `days_taken` (working days of approved leave before today; 0 if it has not started or was still pending), writes history; never moves enquiries back and never brings removed shifts back. It sends a `leave_decided` notice with status `cancelled`: to the requester when an approver cancels; when the requester cancels, to `decided_by` or, if it was still pending, to those who got the `leave_requested` notice. `GET /leave-balances/{employee_id}?year=` returns `entitled`, `approved_days`, `pending_days`, `remaining`, where approved days are the `days` of approved requests plus the `days_taken` of cancelled ones. | FR-6.4, FR-6.5, FR-12.1 |
| SRS-F18 | `POST /attendance/check-in` creates the Dhaka day's row; a second one answers 409 `ALREADY_CHECKED_IN`; on a day of approved leave answers 409 `ON_LEAVE`. Friday, Saturday and a day without a roster entry are accepted. It calls `reassignment.onCheckIn(tx, attendance)` in the same transaction. `POST /attendance/check-out` saves the time on today's row; without a check-in it answers 409 `NOT_CHECKED_IN`, a second one 409 `ALREADY_CHECKED_OUT`. `GET /attendance?date=&page=&page_size=` lists a day (default today): salespeople and staff get only their own row. `isCheckedInNow(employee, now)` is a row for today's Dhaka date with no `check_out_at`. `GET /attendance/missing-check-outs` (manager, owner) lists past days with no check-out. | FR-7.1 to FR-7.3 |
| SRS-F19 | `POST /roster-entries` (manager, owner) takes `employee_id` (an active employee, else 422 naming `employee_id`), `date` (today or later, else 422 naming `date`), `start_time`, `end_time` (30-minute steps, `start < end`), `place` (`shop`, `book_fair_stall`). An exclusion constraint on (`employee_id`, time range) refuses overlaps with 409 `ROSTER_OVERLAP`; a date in the person's approved leave answers 409 `ON_LEAVE`. `GET /roster?week=YYYY-MM-DD` requires a Sunday (else 422 naming `week`) and returns Sunday to Saturday; staff and salespeople get only their own rows. `DELETE /roster-entries/{id}` removes one. A shift covers `[start, end)`. | FR-8.1 to FR-8.4 |

### Reassignment and the book fair

| ID | Requirement | Refines |
|---|---|---|
| SRS-F20 | `POST /enquiries` with `source = book_fair` picks the owner with `pickStallOwner(candidates, customer)`: salespeople with a `book_fair_stall` roster entry covering now, checked in, eligible (SRS-F11) and below the cap; fewest open enquiries, tie by earliest check-in. None: the enquiry is created waiting (`owner_id` null, `waiting = true`) and the owner gets a notice. The first follow-up is due `nextWorkingDay(today)`. The chosen person gets a `book_fair_enquiry` notice. Owner history reason `book_fair`. | FR-10.1 to FR-10.3 |
| SRS-F21 | `reassignment.onLeaveApproved(tx, leave)` locks the open enquiries of the person on leave and the candidate salespeople (`SELECT … FOR UPDATE`, in id order), then for each open enquiry, ordered by pending follow-up due date then id: chooses with the pure `pickColleague(candidates, customer, cap)`; if a candidate is chosen, sets the owner, closes the old pending follow-up with status `moved`, creates a pending follow-up due `nextWorkingDay(today)` for the colleague, writes owner history (reason `leave_approved`) and a notice; recounts open enquiries after each move. | FR-9.1 to FR-9.5 |
| SRS-F22 | `pickColleague` returns: the eligible, checked-in candidate below the cap with the fewest open enquiries (tie: earliest check-in today, then lowest id); or `manager` if eligible checked-in candidates exist but all are at the cap; or `wait` if no eligible candidate is checked in, or if the manager would take it but is on approved leave today. On `manager` the enquiry goes to the active manager with history reason `cap_reached`; on `wait` it becomes waiting (its pending follow-up stays pending with no owner until it moves) and the owner gets one notice per approval listing the waiting enquiries. | FR-9.2 to FR-9.4, FR-11.1 |
| SRS-F23 | `reassignment.onCheckIn(tx, attendance)`: if the person is an eligible salesperson, waiting enquiries they are eligible for (school only if trained) move to them, oldest first, up to the cap, each with a follow-up due the next working day, a notice and owner history (reason `check_in`). Before that, at a check-in by any employee, open enquiries whose owner is on approved leave today become waiting (owner history reason `owner_on_leave`); the shop owner gets one notice that lists those still waiting after the moves. | FR-11.2, FR-11.3 |
| SRS-F24 | `GET /enquiries/unowned` (manager, owner) lists waiting enquiries, oldest first. | FR-11.1 |
| SRS-F25 | `enquiry_owner_history` is append-only (a trigger refuses UPDATE and DELETE). `GET /enquiries/{id}/history` returns owner changes and stage changes with who, when and reason, newest first. | FR-12.2, FR-13.4 |

### Notices, history and screens

| ID | Requirement | Refines |
|---|---|---|
| SRS-F26 | `notifications` rows: `kind` (`order_moved`, `book_fair_enquiry`, `orders_waiting`, `leave_decided`, `leave_requested`), `recipient_id`, `payload`, `read_at`. `GET /notifications` (own, paged, newest first), `GET /notifications/unread-count`, `POST /notifications/{id}/read`, `POST /notifications/read-all` (own unread ones only). Notices are written in the transaction of the event. A notice about leave names the person whose leave it is. The bell in the header shows the unread number and opens the 5 newest notices; opening one marks it read and goes to the order or the leave. The number is asked for again every 30 seconds while the page is in view, and when the person comes back to it. | FR-13.1 |
| SRS-F27 | `audit_events` (append-only) records stage changes, owner changes, leave decisions and cancels, roster changes, employee changes and settings changes with actor, time, entity and before/after values (no personal data beyond ids). | FR-13.4 |
| SRS-F28 | `GET /settings` and `PATCH /settings` (owner) hold `open_orders_cap` (1 to 100, default 15). | FR-9.2, Decision D-1 |
| SRS-F29 | Web screens per role, listed in the application design; print views for the monthly report and the leave approval letter use Noto Sans Bengali; a language switch shows the main labels in Bangla. The Today page and the monthly report draw the numbers of SRS-F12 as charts: won orders of six months, the results of the chosen month, and won orders per salesperson. A salesperson sees only their own numbers and staff see none; every chart also gives its numbers as text and works with the keyboard. | FR-4.3, FR-6.6, FR-13.3 |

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
| Leave | `POST /leave-requests`, `GET /leave-requests`, `GET /leave-requests/{id}`, `POST /leave-requests/{id}/approve`, `POST /leave-requests/{id}/refuse`, `POST /leave-requests/{id}/cancel`, `GET /leave-balances/{employee_id}` | all (own), manager, owner; the owner does not request leave |
| Attendance | `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /attendance?date=`, `GET /attendance/missing-check-outs` | all (own), manager, owner |
| Roster | `GET /roster?week=`, `POST /roster-entries`, `DELETE /roster-entries/{id}` | all (own view), manager, owner (edit) |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/{id}/read`, `POST /notifications/read-all` | all (own) |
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

- Passwords hashed with argon2id; JWT access tokens of 15 minutes and rotating refresh tokens of 7 days, stored hashed and sent only in an `httpOnly`, `SameSite=Strict` cookie; the web app keeps the access token in memory; login failures answer 401 with one generic message; after 5 failed sign-ins for one email within 15 minutes, further tries answer 429 until the 15 minutes pass.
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
| Request and cancel own leave | 403 | yes | yes | yes |
| Approve, refuse or cancel someone's leave | everyone's | salespeople and staff (approving their own: 403) | 403 | 403 |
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
| D-18 | The owner does not request leave. | The owner approves the manager's leave, but nobody could approve the owner's, so the request would stay pending for ever. |
| D-19 | Approved leave can be cancelled up to and including its last day. Only approved leave uses days when it is cancelled, and removed shifts do not come back. | On the last day there is still a day to give back. A person whose leave was never approved was at work. The manager may have filled the shift, so the manager adds it again. |
| D-20 | When the manager or owner creates a non-book-fair enquiry, they select an eligible salesperson with `owner_id` rather than owning it themselves. | Only salespeople normally own enquiries (D-15 makes the cap overflow the one exception for the manager), so letting the manager or owner pick the salesperson at creation keeps ownership clear from the first minute. |
| D-21 | The owner can approve, refuse or cancel anyone's leave, which widens the answer to question 18. New requests of salespeople and staff are still announced to the manager only. | When the manager is away, requests do not wait. The manager decides day to day, so the owner is not told of every request. |
| D-22 | The manager or the owner can win or lose a waiting enquiry; it closes without an owner. | A customer may answer while the order waits. Naming an owner only to close it would put a result on someone who did no work. |
| D-23 | The cap limits automatic moves only, not a new enquiry or a change by hand. | Refusing to record a customer's call would lose the customer, which is the failure in the brief. |
| D-24 | When a customer becomes a school, or a salesperson loses the training flag, open enquiries stay with their owner until the next move. | The brief's rule is about moving an order. The manager can move it by hand at once if needed. |
| D-25 | Deactivating an employee removes their shifts from today on and cancels their pending leave. | The roster would show someone who has left, and the approval list a request nobody needs. |
| D-26 | Cancelling leave sends a notice to the other side. | The person who approved it can plan the days again, and nobody finds out by chance that their own leave is gone. |
| D-27 | A shift cannot be added on a past date; today is allowed. | The roster is a plan. Attendance already shows who was at work. |
| D-28 | A check-in is accepted on a Friday or Saturday and without a shift. | The book fair runs on weekends and helpers are not always rostered. The person counts as at work and can receive orders; their follow-up is due the next working day. |
| D-29 | The bell asks for the number of unread notices every 30 seconds; the server does not push. | Half a minute is soon enough for a shop, and it needs no open connection for every person. |

## Database choice and reason

**PostgreSQL 17.** The key rule needs real transactions with row locks (`SELECT … FOR UPDATE`) so that leave approval or check-in and every move, follow-up, notice and history row commit together. PostgreSQL also gives an exclusion constraint (with `btree_gist`) that refuses overlapping roster entries in the database itself, partial unique indexes for "one pending follow-up per enquiry" and "one check-in per day", check constraints for "an open enquiry has an owner or is waiting", triggers that make history append-only, and full UTF-8 for Bangla text. Tests run on PGlite, PostgreSQL compiled to WebAssembly (a newer major version, so the schema uses only features both have), so a fresh clone needs no database server and no Docker.

## Traceability

The chain runs business need → feature → requirement → story → acceptance criterion → test. The first table links needs to stories; the second links every acceptance criterion to its test.

| Business need | Feature | Requirement | SRS | Stories |
|---|---|---|---|---|
| BG-1 No order left with someone away | F-10, F-12, F-13 | FR-9, FR-11, FR-12 | SRS-F16, SRS-F21 to F25 | F1, F2, F3, F4, F6, F7 |
| BG-2 School orders only to trained staff | F-2, F-10, F-11 | FR-3.5, FR-5.1, FR-9.2, FR-10.1 | SRS-F11, F13, F20, F22, F23 | C2, F1, F3, F4, F5, F7 |
| BG-3 Every enquiry owned and followed up | F-3, F-4, F-5, F-11 | FR-1, FR-2, FR-3, FR-10 | SRS-F01 to F11, F20 | A1, A2, A3, A4, A5, B1, B2, F5 |
| BG-4 Monthly results per salesperson | F-6 | FR-4 | SRS-F12, F29 | B3 |
| BG-5 Leave, attendance and roster in one place | F-7, F-8, F-9 | FR-6, FR-7, FR-8 | SRS-F14 to F19 | D1, D2, D3, D4, D5, E1, E2, E3 |
| BG-6 Every change traceable | F-13 | FR-12.2, FR-13.4 | SRS-F25, F27 | F6, G5 |
| Common rules: access, errors, time, money, language, notices | F-1, F-14, F-15 | FR-5.3, FR-13, NFR-1 to NFR-8 | SRS-F26, F28, F29, SRS-N01 to N09 | C1, C3, G1, G2, G3, G4 |

| Story | Requirement | Acceptance criterion | Test |
|---|---|---|---|
| A1 Record a customer | FR-1.1, FR-1.4; SRS-F01, SRS-N08 | AC-A1.1 | `creates a customer with a name, type and phone` |
| A1 Record a customer | FR-1.1, FR-1.4; SRS-F01, SRS-N08 | AC-A1.2 | `rejects a customer without a name with 422 naming name` |
| A1 Record a customer | FR-1.1, FR-1.4; SRS-F01, SRS-N08 | AC-A1.3 | `saves a Bangla customer name unchanged` |
| A1 Record a customer | FR-1.1, FR-1.4; SRS-F01, SRS-N08 | AC-A1.4 | `refuses customer changes to staff with 403` |
| A1 Record a customer | FR-1.1; SRS-F01, SRS-F02 | AC-A1.5 | `refuses customer details that are too long` |
| A1 Record a customer | FR-1.1, FR-3.5; SRS-F01, D-24 | AC-A1.6 | `keeps the owner when a customer becomes a school` |
| A2 Find a customer and see their history | FR-1.2, FR-1.3, FR-13.2; SRS-F02, SRS-F03, SRS-N03 | AC-A2.1 | `finds a customer by a Bangla name` |
| A2 Find a customer and see their history | FR-1.2, FR-1.3, FR-13.2; SRS-F02, SRS-F03, SRS-N03 | AC-A2.2 | `shows a customer's enquiries and contacts newest first` |
| A2 Find a customer and see their history | FR-1.2, FR-1.3, FR-13.2; SRS-F02, SRS-F03, SRS-N03 | AC-A2.3 | `logs a contact on the customer history` |
| A2 Find a customer and see their history | FR-1.2, FR-1.3, FR-13.2; SRS-F02, SRS-F03, SRS-N03 | AC-A2.4 | `pages the customer list` |
| A3 Record an enquiry with its first follow-up | FR-2.1, FR-3.1; SRS-F04, SRS-F08 | AC-A3.1 | `creates an enquiry owned by me with one pending follow-up` |
| A3 Record an enquiry with its first follow-up | FR-2.1, FR-3.1; SRS-F04, SRS-F08 | AC-A3.2 | `refuses a first follow-up on a Friday or Saturday` |
| A3 Record an enquiry with its first follow-up | FR-2.1, FR-3.1; SRS-F04, SRS-F08 | AC-A3.3 | `rejects an enquiry without a customer with 422 naming customer_id` |
| A3 Record an enquiry with its first follow-up | FR-2.1, FR-3.1; SRS-F04, SRS-F08 | AC-A3.4 | `answers 404 for another salesperson's enquiry` |
| A3 Record an enquiry with its first follow-up | FR-2.1, FR-3.1; SRS-F04, D-20 | AC-A3.5 | `lets the manager create an enquiry for a chosen salesperson` |
| A3 Record an enquiry with its first follow-up | FR-2.1, FR-3.1; SRS-F04, D-20 | AC-A3.6 | `requires owner_id when a manager or owner creates an enquiry` |
| A3 Record an enquiry with its first follow-up | FR-2.1, FR-3.5; SRS-F04, SRS-F11, D-20 | AC-A3.7 | `refuses creating an enquiry for an ineligible salesperson` |
| A3 Record an enquiry with its first follow-up | FR-2.1; SRS-F04, D-20 | AC-A3.8 | `refuses owner_id from a salesperson creating an enquiry` |
| A3 Record an enquiry with its first follow-up | FR-2.1; SRS-F04 | AC-A3.9 | `refuses an unknown customer or a value that is too large` |
| A3 Record an enquiry with its first follow-up | FR-2.1; SRS-F04, D-23 | AC-A3.10 | `lets a salesperson at the cap record a new enquiry` |
| A3 Record an enquiry with its first follow-up | FR-2.1; SRS-F04, SRS-F25 | AC-A3.11 | `starts the owner history of a new enquiry` |
| A4 Move an enquiry through its stages | FR-2.2 to FR-2.4, FR-3.3; SRS-F05, SRS-F06 | AC-A4.1 | `moves a new enquiry to quotation` |
| A4 Move an enquiry through its stages | FR-2.2 to FR-2.4, FR-3.3; SRS-F05, SRS-F06 | AC-A4.2 | `closes the pending follow-up when an enquiry is won` |
| A4 Move an enquiry through its stages | FR-2.2 to FR-2.4, FR-3.3; SRS-F05, SRS-F06 | AC-A4.3 | `refuses a lost enquiry without a reason` |
| A4 Move an enquiry through its stages | FR-2.2 to FR-2.4, FR-3.3; SRS-F05, SRS-F06 | AC-A4.4 | `requires a note when the lost reason is other` |
| A4 Move an enquiry through its stages | FR-2.2 to FR-2.4, FR-3.3; SRS-F05, SRS-F06 | AC-A4.5 | `refuses won straight from new` |
| A4 Move an enquiry through its stages | FR-2.2 to FR-2.4, FR-3.3; SRS-F05, SRS-F06 | AC-A4.6 | `keeps won and lost final` |
| A4 Move an enquiry through its stages | FR-3.3; SRS-F06, D-22 | AC-A4.7 | `lets the manager close a waiting enquiry` |
| A5 List enquiries with filters | FR-2.5; SRS-F07 | AC-A5.1 | `filters enquiries by stage and sorts by next follow-up` |
| A5 List enquiries with filters | FR-2.5; SRS-F07 | AC-A5.2 | `lists only a salesperson's own enquiries` |
| A5 List enquiries with filters | FR-2.5; SRS-F07 | AC-A5.3 | `refuses the owner filter to a salesperson` |
| B1 Complete a follow-up and set the next one | FR-3.1, FR-3.2; SRS-F09 | AC-B1.1 | `completes a follow-up and creates the next one` |
| B1 Complete a follow-up and set the next one | FR-3.1, FR-3.2; SRS-F09 | AC-B1.2 | `requires the next follow-up date on an open enquiry` |
| B1 Complete a follow-up and set the next one | FR-3.1, FR-3.2; SRS-F09 | AC-B1.3 | `refuses a next follow-up on a weekend day` |
| B1 Complete a follow-up and set the next one | FR-3.2; SRS-F09 | AC-B1.4 | `refuses completing a follow-up that is already closed` |
| B1 Complete a follow-up and set the next one | FR-3.4; SRS-F10 | AC-B1.5 | `lists my follow-ups due today or earlier` |
| B2 See follow-ups two working days late | FR-3.4; SRS-F10 | AC-B2.1 | `lists a follow-up due Thursday as late on Monday` |
| B2 See follow-ups two working days late | FR-3.4; SRS-F10 | AC-B2.2 | `does not count Friday and Saturday as late days` |
| B2 See follow-ups two working days late | FR-3.4; SRS-F10 | AC-B2.3 | `refuses the late list to a salesperson` |
| B2 See follow-ups two working days late | FR-3.4; SRS-F10 | AC-B2.4 | `lists a waiting order on the late list` |
| B3 Read the monthly report | FR-4.1 to FR-4.3; SRS-F12 | AC-B3.1 | `reports won, lost and open enquiries per salesperson` |
| B3 Read the monthly report | FR-4.1 to FR-4.3; SRS-F12 | AC-B3.2 | `counts a win by its Dhaka month` |
| B3 Read the monthly report | FR-4.1 to FR-4.3; SRS-F12 | AC-B3.3 | `shows a salesperson only their own report row` |
| B3 Read the monthly report | FR-4.1 to FR-4.3; SRS-F12 | AC-B3.4 | `rejects an invalid report month` |
| B3 Read the monthly report | FR-4.1 to FR-4.3; SRS-F12 | AC-B3.5 | `adds unowned and manager enquiries to the team total` |
| B3 Read the monthly report | FR-4.1 to FR-4.3; SRS-F12 | AC-B3.6 | `prints the monthly report with Bangla names` |
| B3 Read the monthly report | FR-4.1; SRS-F12 | AC-B3.7 | `refuses a report for a future month` |
| B3 Read the monthly report | FR-4.1; SRS-F12 | AC-B3.8 | `reports someone who has left only in months with numbers` |
| C1 Sign in | FR-5.3; SRS security | AC-C1.1 | `signs in with email and password` |
| C1 Sign in | FR-5.3; SRS security | AC-C1.2 | `answers 401 with one message for any failed sign-in` |
| C1 Sign in | FR-5.3; SRS security | AC-C1.3 | `refuses sign-in to a deactivated employee` |
| C1 Sign in | FR-5.3; SRS security | AC-C1.4 | `answers 401 without a valid token` |
| C1 Sign in | FR-5.3; SRS security | AC-C1.5 | `limits repeated failed sign-ins` |
| C2 Manage employees | FR-5.1, FR-5.2; SRS-F13 | AC-C2.1 | `creates an employee and stores only a password hash` |
| C2 Manage employees | FR-5.1, FR-5.2; SRS-F13 | AC-C2.2 | `refuses employee changes to the manager` |
| C2 Manage employees | FR-5.1, FR-5.2; SRS-F13 | AC-C2.3 | `refuses a duplicate login email` |
| C2 Manage employees | FR-5.1, FR-5.2; SRS-F13 | AC-C2.4 | `allows the school training flag only for salespeople` |
| C2 Manage employees | FR-5.1, FR-5.2; SRS-F13 | AC-C2.5 | `refuses to deactivate a salesperson with open enquiries` |
| C2 Manage employees | FR-5.2; SRS-F13, D-25 | AC-C2.6 | `removes coming shifts and pending leave when an employee is deactivated` |
| C3 Set the open orders cap | SRS-F28; D-1 | AC-C3.1 | `uses the open orders cap set by the owner` |
| C3 Set the open orders cap | SRS-F28; D-1 | AC-C3.2 | `rejects a cap below 1` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.1 | `counts a Sunday to Thursday request as 5 working days` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.2 | `skips Friday and Saturday when counting leave` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.3 | `refuses leave longer than the balance` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.4 | `refuses leave that crosses a calendar year` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.5 | `refuses leave that overlaps my own leave` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.6 | `refuses leave that starts in the past` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.7 | `notifies the approver of a new leave request` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.8 | `answers 404 for a colleague's leave request` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.9 | `counts leave against the balance of its own year` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.10 | `refuses leave without a working day` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.11 | `refuses a leave reason longer than 500 characters` |
| D1 Request leave | FR-6.1, FR-6.2; SRS-F14, SRS-F15 | AC-D1.12 | `refuses a leave request from the owner` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-16 | AC-D2.1 | `approves a leave request and notifies the requester` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-16 | AC-D2.2 | `refuses leave approval to staff` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-16 | AC-D2.3 | `refuses approving your own leave` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-16 | AC-D2.4 | `refuses a leave request without using the balance` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-16 | AC-D2.5 | `removes shifts on the days of approved leave` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-16 | AC-D2.6 | `refuses approving leave after its last day` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-16 | AC-D2.7 | `refuses deciding a leave request twice` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-16 | AC-D2.8 | `approves leave that uses the whole balance` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-16 | AC-D2.9 | `checks the balance again when leave is approved` |
| D2 Approve or refuse leave | FR-6.3, FR-6.7; SRS-F16, D-21 | AC-D2.10 | `lets the owner approve leave of salespeople and staff` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17 | AC-D3.1 | `returns the days of cancelled leave to the balance` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17 | AC-D3.2 | `refuses cancelling leave after its last day` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17 | AC-D3.3 | `returns only the days not taken when leave is cancelled part way` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17 | AC-D3.4 | `lets the approver cancel leave` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17 | AC-D3.5 | `uses no days when pending leave is cancelled` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17 | AC-D3.6 | `lets leave be cancelled on its last day` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17 | AC-D3.7 | `does not bring back removed shifts when leave is cancelled` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17, D-21 | AC-D3.8 | `lets the owner cancel anyone's leave` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17, D-26 | AC-D3.9 | `notifies the approver when the requester cancels leave` |
| D3 Cancel leave | FR-6.4, FR-12.1; SRS-F17, D-26 | AC-D3.10 | `notifies the requester when the approver cancels leave` |
| D4 Only approved leave counts | FR-6.5; BR-5 | AC-D4.1 | `lets a person with pending leave check in and be rostered` |
| D4 Only approved leave counts | FR-6.5; BR-5 | AC-D4.2 | `keeps a person with refused leave eligible for orders` |
| D4 Only approved leave counts | FR-6.5; BR-5 | AC-D4.3 | `does not move orders for pending leave` |
| D5 Print a leave letter | FR-6.6; SRS-F29 | AC-D5.1 | `prints a leave letter with a Bangla name` |
| D5 Print a leave letter | FR-6.6; SRS-F29 | AC-D5.2 | `prints a letter only for approved leave` |
| E1 Check in and check out | FR-7.1, FR-7.2; SRS-F18 | AC-E1.1 | `checks in once a day` |
| E1 Check in and check out | FR-7.1, FR-7.2; SRS-F18 | AC-E1.2 | `refuses a second check-in on the same day` |
| E1 Check in and check out | FR-7.1, FR-7.2; SRS-F18 | AC-E1.3 | `refuses a check-out without a check-in` |
| E1 Check in and check out | FR-7.1, FR-7.2; SRS-F18 | AC-E1.4 | `refuses a check-in on a day of approved leave` |
| E1 Check in and check out | FR-7.1, FR-7.2; SRS-F18 | AC-E1.5 | `checks out once a day` |
| E1 Check in and check out | FR-7.1, FR-7.2; SRS-F18 | AC-E1.6 | `refuses a second check-out on the same day` |
| E1 Check in and check out | FR-7.1, FR-7.2; SRS-F15, SRS-F18 | AC-E1.7 | `lists only their own leave and attendance for staff and salespeople` |
| E1 Check in and check out | FR-7.1, FR-7.2; SRS-F18, D-28 | AC-E1.8 | `allows a check-in on a weekend day without a shift` |
| E2 Spot a forgotten check-out | FR-7.3; SRS-F18, D-6 | AC-E2.1 | `lists a day without a check-out` |
| E2 Spot a forgotten check-out | FR-7.3; SRS-F18, D-6 | AC-E2.2 | `does not count yesterday's open check-in as checked in now` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19 | AC-E3.1 | `creates a roster entry at the book fair stall` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19 | AC-E3.2 | `refuses a roster entry that overlaps another` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19 | AC-E3.3 | `allows back-to-back shifts` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19 | AC-E3.4 | `refuses a roster entry on a day of approved leave` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19 | AC-E3.5 | `requires the roster week to start on a Sunday` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19 | AC-E3.6 | `shows staff only their own shifts and refuses roster changes` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19 | AC-E3.7 | `removes a roster entry` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19 | AC-E3.8 | `refuses a roster entry for an unknown or deactivated employee` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19 | AC-E3.9 | `refuses a shift that ends before it starts or is not in 30-minute steps` |
| E3 Build the weekly roster | FR-8.1 to FR-8.4; SRS-F19, D-27 | AC-E3.10 | `refuses a shift on a past date` |
| F1 Move open orders when leave is approved | FR-9.1, FR-9.5; SRS-F16, SRS-F21, SRS-N06 | AC-F1.1 | `moves a school order only to a colleague trained for school accounts` |
| F1 Move open orders when leave is approved | FR-9.1, FR-9.5; SRS-F16, SRS-F21, SRS-N06 | AC-F1.2 | `moves open orders to the checked-in colleague with the fewest open orders` |
| F1 Move open orders when leave is approved | FR-9.1, FR-9.5; SRS-F16, SRS-F21, SRS-N06 | AC-F1.3 | `gives the colleague a notice and a follow-up due the next working day` |
| F1 Move open orders when leave is approved | FR-9.1, FR-9.5; SRS-F16, SRS-F21, SRS-N06 | AC-F1.4 | `rolls back the approval when moving the orders fails` |
| F1 Move open orders when leave is approved | FR-9.1, FR-9.5; SRS-F16, SRS-F21, SRS-N06 | AC-F1.5 | `moves only open orders` |
| F2 Choose the colleague fairly | FR-9.2 to FR-9.4; SRS-F22, D-1, D-4 | AC-F2.1 | `recounts open orders after each move` |
| F2 Choose the colleague fairly | FR-9.2 to FR-9.4; SRS-F22, D-1, D-4 | AC-F2.2 | `breaks a tie by the earliest check-in` |
| F2 Choose the colleague fairly | FR-9.2 to FR-9.4; SRS-F22, D-1, D-4 | AC-F2.3 | `sends the order to the manager when every colleague is at the cap` |
| F2 Choose the colleague fairly | FR-9.2 to FR-9.4; SRS-F22, D-1, D-4 | AC-F2.4 | `skips colleagues on leave, not checked in or checked out` |
| F2 Choose the colleague fairly | FR-9.2 to FR-9.4; SRS-F22, D-1, D-4 | AC-F2.5 | `keeps the order waiting when the manager is on leave too` |
| F3 Keep orders waiting when nobody is eligible | FR-11.1; SRS-F22, SRS-F24 | AC-F3.1 | `keeps orders waiting and tells the owner when nobody is checked in` |
| F3 Keep orders waiting when nobody is eligible | FR-11.1; SRS-F22, SRS-F24 | AC-F3.2 | `keeps a school order waiting when no trained colleague is checked in` |
| F3 Keep orders waiting when nobody is eligible | FR-11.1; SRS-F22, SRS-F24 | AC-F3.3 | `lists unowned orders for the manager` |
| F4 Move waiting orders at the next check-in | FR-11.2, FR-11.3; SRS-F23, D-13 | AC-F4.1 | `moves a waiting order at the next eligible check-in` |
| F4 Move waiting orders at the next check-in | FR-11.2, FR-11.3; SRS-F23, D-13 | AC-F4.2 | `keeps a school order waiting at an untrained check-in` |
| F4 Move waiting orders at the next check-in | FR-11.2, FR-11.3; SRS-F23, D-13 | AC-F4.3 | `moves waiting orders only up to the cap` |
| F4 Move waiting orders at the next check-in | FR-11.2, FR-11.3; SRS-F23, D-13 | AC-F4.4 | `moves orders still held by someone on leave at the next check-in` |
| F5 Route a book fair enquiry to the person at the stall | FR-10.1 to FR-10.3; SRS-F20 | AC-F5.1 | `sends a book fair enquiry to the person at the stall` |
| F5 Route a book fair enquiry to the person at the stall | FR-10.1 to FR-10.3; SRS-F20 | AC-F5.2 | `does not count a shift's end time as at the stall` |
| F5 Route a book fair enquiry to the person at the stall | FR-10.1 to FR-10.3; SRS-F20 | AC-F5.3 | `keeps a book fair enquiry waiting when nobody is at the stall` |
| F5 Route a book fair enquiry to the person at the stall | FR-10.1 to FR-10.3; SRS-F20 | AC-F5.4 | `keeps a school's book fair enquiry for a trained colleague` |
| F5 Route a book fair enquiry to the person at the stall | FR-10.1 to FR-10.3; SRS-F20 | AC-F5.5 | `gives a book fair enquiry to the person at the stall with the fewest open orders` |
| F5 Route a book fair enquiry to the person at the stall | FR-10.1 to FR-10.3; SRS-F20 | AC-F5.6 | `keeps a book fair enquiry waiting when the person at the stall is at the cap` |
| F6 Keep the owner history after a cancel | FR-12.1, FR-12.2; SRS-F17, SRS-F25 | AC-F6.1 | `keeps moved orders with the colleague when leave is cancelled` |
| F6 Keep the owner history after a cancel | FR-12.1, FR-12.2; SRS-F17, SRS-F25 | AC-F6.2 | `shows who held each order and why` |
| F6 Keep the owner history after a cancel | FR-12.1, FR-12.2; SRS-F17, SRS-F25 | AC-F6.3 | `keeps the owner history append-only` |
| F7 Change an owner by hand | FR-3.5 to FR-3.7; SRS-F11, D-15 | AC-F7.1 | `gives a waiting order to a chosen salesperson` |
| F7 Change an owner by hand | FR-3.5 to FR-3.7; SRS-F11, D-15 | AC-F7.2 | `refuses giving a school order to an untrained salesperson` |
| F7 Change an owner by hand | FR-3.5 to FR-3.7; SRS-F11, D-15 | AC-F7.3 | `refuses an owner change to a salesperson` |
| F7 Change an owner by hand | FR-3.6; SRS-F11 | AC-F7.4 | `refuses changing the owner of a closed enquiry` |
| G1 Get clear errors | NFR-1, NFR-2; SRS-N01, SRS-N02 | AC-G1.1 | `answers 422 naming every bad field without a stack trace` |
| G1 Get clear errors | NFR-1, NFR-2; SRS-N01, SRS-N02 | AC-G1.2 | `hides internal errors behind a request id` |
| G2 See Dhaka time and taka everywhere | NFR-3, NFR-4; SRS-N04, SRS-N05 | AC-G2.1 | `formats taka with the sign and Bangladeshi grouping` |
| G2 See Dhaka time and taka everywhere | NFR-3, NFR-4; SRS-N04, SRS-N05 | AC-G2.2 | `shows times in Dhaka time` |
| G2 See Dhaka time and taka everywhere | NFR-3, NFR-4; SRS-N04, SRS-N05 | AC-G2.3 | `judges dates in Dhaka time` |
| G3 Read my notices | FR-13.1; SRS-F26 | AC-G3.1 | `marks a notice read and updates the unread count` |
| G3 Read my notices | FR-13.1; SRS-F26 | AC-G3.2 | `answers 404 for someone else's notice` |
| G3 Read my notices | FR-13.1; SRS-F26 | AC-G3.3 | `marks all my notices read and nobody else's` |
| G3 Read my notices | FR-13.1; SRS-F26 | AC-G3.4 | `says whose leave a notice is about and opens the right page` |
| G3 Read my notices | FR-13.1; SRS-F26 | AC-G3.5 | `opens the newest notices from the bell and marks the opened one read` |
| G3 Read my notices | FR-13.1; SRS-F26 | AC-G3.6 | `reads a leave request from the bell with the keyboard` |
| G4 Use the screens in Bangla, on a phone and with the keyboard | FR-13.3, NFR-8; SRS-N09, SRS-F29 | AC-G4.1 | `switches the main labels to Bangla` |
| G4 Use the screens in Bangla, on a phone and with the keyboard | FR-13.3, NFR-8; SRS-N09, SRS-F29 | AC-G4.2 | `fits the enquiry list on a phone` |
| G4 Use the screens in Bangla, on a phone and with the keyboard | FR-13.3, NFR-8; SRS-N09, SRS-F29 | AC-G4.3 | `signs in and opens follow-ups with the keyboard only` |
| G4 Use the screens in Bangla, on a phone and with the keyboard | FR-13.3, NFR-8; SRS-N09, SRS-F29 | AC-G4.4 | `hides CRM screens from staff` |
| G5 Keep a history of key changes | FR-13.4; SRS-F27 | AC-G5.1 | `records key changes in the history` |
| G5 Keep a history of key changes | FR-13.4; SRS-F27 | AC-G5.2 | `keeps passwords and personal data out of the logs` |
