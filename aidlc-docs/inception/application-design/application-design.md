# Application design

BMAD agent: Architect

This document brings the design together: the rules every unit follows, the API outline, the screens and the look. The details are in the documents beside it.

| Document | What it holds |
|---|---|
| `architecture.md` | Back end and front end diagram, request flow of a leave approval, deployment |
| `data-model.md` | ERD, database rules, indexes |
| `components.md` | API modules, web areas, browser tests |
| `component-methods.md` | Pure rules and service methods |
| `services.md` | Transactions that cross modules |
| `component-dependency.md` | Dependency matrix and data flow |
| `unit-of-work.md`, `unit-of-work-dependency.md`, `unit-of-work-story-map.md` | Who builds what, and what units expect from each other |

## Rules every unit follows

Four people build at the same time. These rules keep their parts fitting together.

| ID | Rule | What goes wrong without it |
|---|---|---|
| AD-1 | Business rules are pure functions in `*.rules.ts`. Services load, call the rule, save. | The same rule gets written twice, differently |
| AD-2 | Only `OwnershipService` changes `enquiries.owner_id` or `waiting`. The one exception is the insert of a new enquiry. | A move without its follow-up, notice or history |
| AD-3 | A method that takes `tx` joins that transaction. Only a service method called by a controller opens one. | Half of a leave approval saved |
| AD-4 | Locks are always taken in this order: employees by id, then the leave request, then enquiries by id. | Two requests wait for each other and one fails |
| AD-5 | "Now" and "today" come from `Clock`, never from `new Date()`. | Tests that pass only on some days, or dates judged in UTC |
| AD-6 | Queries carry the owner filter from `Ctx`; a missing row answers 404. | One salesperson reads another's orders |
| AD-7 | Errors are thrown as `AppError(status, code, field?)`; the filter turns them into problem+json. | Screens cannot show the right message |
| AD-8 | JSON and database names are snake_case, code is camelCase, files are kebab-case. | The web client guesses at field names |
| AD-9 | Every state change calls `AuditService.record` in the same transaction, with ids and values but no names, phones or notes. | Gaps in the history, or personal data in it |
| AD-10 | A unit changes only its own folders. The schema, `common` and `ui` change through their owner (`common` and the schema: core; `ui`: web). | Merge conflicts on the last evening |

## API outline

Base path `/api/v1`. Full details are in the OpenAPI file. "Own" means a record of someone else answers 404.

| Method and path | Unit | Roles | Success | Main refusals |
|---|---|---|---|---|
| `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /me` | core | all | 200, 204 | 401, 429 |
| `GET /employees` | core | owner, manager | 200 | 403 |
| `POST /employees`, `PATCH /employees/{id}`, `POST /employees/{id}/deactivate` | core | owner | 201, 200 | 403, 409 `EMAIL_TAKEN`, 409 `HAS_OPEN_ENQUIRIES`, 409 `OWN_ACCOUNT`, 422 |
| `GET /settings`, `PATCH /settings` | core | owner | 200 | 403, 422 |
| `GET /enquiries/unowned` | core | manager, owner | 200 | 403 |
| `GET /customers`, `POST /customers`, `GET /customers/{id}`, `PATCH /customers/{id}`, `POST /customers/{id}/contacts` | crm | salesperson, manager, owner | 200, 201 | 403, 404, 422 |
| `GET /enquiries`, `POST /enquiries`, `GET /enquiries/{id}`, `GET /enquiries/{id}/history` | crm | salesperson (own), manager, owner | 200, 201 | 403, 404, 409 `OWNER_NOT_ELIGIBLE`, 422 |
| `PATCH /enquiries/{id}/stage` | crm | salesperson (own), manager, owner | 200 | 404, 409 `INVALID_STAGE_CHANGE`, 422 |
| `PATCH /enquiries/{id}/owner` | crm | manager, owner | 200 | 403, 404, 409 `OWNER_NOT_ELIGIBLE`, `ENQUIRY_CLOSED` |
| `GET /follow-ups?due=today`, `POST /follow-ups/{id}/complete` | crm | salesperson (own), manager, owner | 200 | 404, 409 `FOLLOW_UP_CLOSED`, 422 `NOT_A_WORKING_DAY` |
| `GET /follow-ups/late` | crm | manager, owner | 200 | 403 |
| `GET /reports/enquiries?month=` | crm | manager, owner, salesperson (own row) | 200 | 403, 422 |
| `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/{id}/read`, `POST /notifications/read-all` | crm | all (own) | 200, 204 | 404 |
| `POST /leave-requests`, `GET /leave-requests`, `GET /leave-requests/{id}`, `GET /leave-balances/{employee_id}` | hr | all (own), manager, owner | 201, 200 | 403 (the owner requesting), 404, 409 `LEAVE_OVERLAP`, 422 `LEAVE_EXCEEDS_BALANCE` |
| `POST /leave-requests/{id}/approve`, `POST /leave-requests/{id}/refuse` | hr | manager, owner | 200 | 403 `SELF_APPROVAL`, 404, 409 `LEAVE_ENDED`, `LEAVE_DECIDED`, 422 `LEAVE_EXCEEDS_BALANCE` |
| `POST /leave-requests/{id}/cancel` | hr | requester; manager (salespeople and staff), owner (anyone) | 200 | 404, 409 `LEAVE_ENDED`, `LEAVE_DECIDED` |
| `POST /attendance/check-in`, `POST /attendance/check-out` | hr | all | 201, 200 | 409 `ALREADY_CHECKED_IN`, `NOT_CHECKED_IN`, `ALREADY_CHECKED_OUT`, `ON_LEAVE` |
| `GET /attendance?date=`, `GET /attendance/missing-check-outs` | hr | all (own); the second: manager, owner | 200 | 403 |
| `GET /roster?week=`, `POST /roster-entries`, `DELETE /roster-entries/{id}` | hr | all (own view); changes: manager, owner | 200, 201, 204 | 403, 409 `ROSTER_OVERLAP`, `ON_LEAVE`, 422 (a past date included) |
| `GET /health` | core | public | 200 | |

Two answers carry the story of a move to the screen. Approving leave returns `{ leave, moved: [{ enquiry_id, title, customer_name, to_name }], waiting: [...], removed_shifts: [...] }`. Checking in returns `{ attendance, moved: [...], waiting_count }`.

## Screens

| Screen | Path | Roles | What it is for |
|---|---|---|---|
| Sign in | `/sign-in` | all | Email and password |
| Today | `/` | all | Salesperson: check in, follow-ups due and late, orders received today. Manager: leave to approve, late follow-ups, unowned orders, who is at work. Owner: unowned orders, this month's results, leave to approve. Staff: check in, this week's shifts, leave balance |
| Customers | `/customers` | salesperson, manager, owner | Search in English or Bangla, filter by type, add |
| Customer | `/customers/:id` | salesperson, manager, owner | Details and history on one timeline, log a contact, start an enquiry |
| Enquiries | `/enquiries` | salesperson, manager, owner | Filters, next follow-up first, late ones marked |
| New enquiry | `/enquiries/new` | salesperson, manager, owner | Fast entry; the book fair source explains who will get it |
| Enquiry | `/enquiries/:id` | salesperson (own), manager, owner | Stage steps, follow-up, owner history, change owner (manager, owner) |
| Late and unowned | `/follow-ups/late` | manager, owner | Late follow-ups and orders without an owner, with "Give to" |
| Monthly report | `/reports` | salesperson (own row), manager, owner | Month picker, table, print view |
| Leave | `/leave` | manager, salesperson, staff | Balance, own requests, new request that shows its working days before sending |
| Leave to approve | `/leave/approvals` | manager, owner | Approve or refuse; the result shows what moved, to whom, what waits, and removed shifts |
| Leave letter | `/leave/:id/letter` | requester, manager, owner | Print view in English and Bangla |
| Attendance | `/attendance` | manager, owner | Who is at work now, by date, missing check-outs |
| Roster | `/roster` | all | Week from Sunday to Saturday; stall shifts stand out; add and remove (manager, owner) |
| Employees | `/employees` | owner | Add, edit, deactivate, trained for schools |
| Settings | `/settings` | owner | Open orders cap |
| Notices | `/notices` | all | From the bell; each notice links to its order or leave |

Every screen has its loading, empty, error and success state. Buttons that change data are disabled while they work. A destructive step (refuse, cancel, deactivate, lost) asks for confirmation in a dialog that names the thing.

## Look and feel

The shop is full of paper, ink and cloth spines, and the screens borrow from that. They stay calm, so the one thing that needs action stands out.

| Token | Value | Use |
|---|---|---|
| `--paper` | `#FBF7F0` | Page background |
| `--surface` | `#FFFFFF` | Cards, tables, fields |
| `--ink` | `#23201B` | Text (15.2:1 on paper) |
| `--ink-soft` | `#655E53` | Secondary text (6.0:1 on paper) |
| `--spine` | `#1F5C46` | Main colour: menu, main button, links (7.8:1 with white) |
| `--spine-tint` | `#DDEBE3` | Won, approved, at work |
| `--act` on `--act-tint` | `#8A4B08` on `#FCEBD0` | Needs action: late, waiting, to approve (5.8:1) |
| `--stop` on `--stop-tint` | `#9F2A1D` on `#FBE4E0` | Errors, lost, refused (6.1:1) |
| `--info` on `--info-tint` | `#24507A` on `#E0EAF3` | New, book fair stall (6.9:1) |
| `--line` | `#8C8372` | Field borders (3.5:1 on paper) |

- **Type:** Noto Sans and Noto Sans Bengali, served by the app itself; sizes 14, 16, 20, 26 px; numbers in tables line up.
- **Space:** steps of 4 px; cards with 8 px corners and a thin line, no heavy shadows.
- **Status is never colour alone:** every badge has a word.
- **Menu:** a side rail that looks like a cloth spine, because the owner has ten pages; the entries come from `web/src/app/screens.tsx`.
- **Phone:** below 640 px tables become cards, the menu becomes a bottom bar with four entries and "More", and touch targets are 44 px or more.
- **Keyboard:** a skip link, a 3 px focus ring in `--spine`, Esc closes dialogs and focus returns to the button that opened them.
- **Print:** report and leave letter print in black on white, without the menu.

## Coverage of the brief

| Brief | Where |
|---|---|
| 1, 2, 3 | customers, enquiries |
| 4 | reports |
| 5 | employees, auth |
| 6 | leave |
| 7 | attendance |
| 8 | roster |
| 9, 11, 12 | reassignment, called by leave, attendance and enquiries |
| 10 | enquiries with `StallService` in roster |
