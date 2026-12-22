# Component methods

BMAD agent: Architect

Signatures in TypeScript. `Ctx` is the caller context `{ employeeId, role }`. `Tx` is an open transaction. `Day` is a Dhaka date as `YYYY-MM-DD`. The detailed rules are in the SRS.

## Pure rules (no framework, no database)

| File | Function | Returns |
|---|---|---|
| `common/working-days.ts` | `isWorkingDay(day)`, `nextWorkingDay(day)`, `countWorkingDays(start, end)`, `workingDaysLate(dueOn, today)` | boolean, Day, number, number |
| `common/clock.ts` | `Clock.now()`, `Clock.today()`, `dhakaDay(date)`, `dhakaMonthRange(month)` | Date, Day, Day, `{ startUtc, endUtc }` |
| `common/money.ts` | `formatTaka(amount)` | `৳ 1,20,000` |
| `enquiries/stage.rules.ts` | `nextStage(current, target, input)` | `{ ok: true }` or `{ ok: false, code, field? }` |
| `reassignment/colleague.rules.ts` | `isEligible(candidate, customerType)`, `byTurn(a, b)`, `pickColleague(candidates, customerType, cap, managerId)` | boolean; sort order; `{ kind: 'colleague', id }`, `{ kind: 'manager', id }` or `{ kind: 'wait' }` |
| `leave/leave.rules.ts` | `remainingDays(entitled, requests)`, `checkRequest(input, today, remaining)`, `daysTaken(leave, today)` | number; `{ ok }` or `{ code, field }`; number |
| `roster/stall.rules.ts` | `pickStallOwner(candidates, customerType, cap)` | employee id or null |
| `reports/report.rules.ts` | `buildReport(rows)` | rows per person, unowned row, team row |

`Candidate` is `{ id, trainedForSchools, checkedInAt, openCount }`. Callers pass only active salespeople who are checked in now and not on approved leave today.

## Services

| Service | Unit | Methods |
|---|---|---|
| `AuthService` | core | `login(email, password)`, `refresh(token)`, `logout(token)`, `me(ctx)` |
| `EmployeesService` | core | `create(ctx, dto)`, `update(ctx, id, dto)`, `deactivate(ctx, id)`, `list(ctx, query)` |
| `SettingsService` | core | `get(ctx)`, `update(ctx, dto)`, `openOrdersCap(tx)` |
| `PresenceService` | core | `isOnLeave(tx, employeeId, day)`, `candidates(tx, { except? })`, `managerAtHand(tx, { except? })`, `onLeaveToday(tx)`, `lockSalespeople(tx, also?)` (`also`: other employees to lock in the same id order, such as the requester) |
| `OwnershipService` | core | `assign(tx, { enquiryId, toId, reason, actorId, followUp })`, `setWaiting(tx, { enquiryId, reason, actorId })`, `openCount(tx, employeeId)` |
| `ReassignmentService` | core | `onLeaveApproved(tx, leave)`, `onCheckIn(tx, attendance)`, both returning `{ moved, waiting }`; `unowned(query)` |
| `AuditService` | core | `record(tx, { actorId, entity, entityId, action, before, after })` |
| `NotificationsService` | core, crm | `notify(tx, { recipientId, kind, payload })`; `list(ctx, query)`, `unreadCount(ctx)`, `markRead(ctx, id)` |
| `CustomersService` | crm | `create(ctx, dto)`, `update(ctx, id, dto)`, `get(ctx, id)`, `list(ctx, query)`, `addContact(ctx, id, dto)` |
| `EnquiriesService` | crm | `create(ctx, dto)`, `get(ctx, id)`, `list(ctx, query)`, `changeStage(ctx, id, dto)`, `changeOwner(ctx, id, dto)`, `history(ctx, id)` |
| `FollowUpsService` | crm | `complete(ctx, id, dto)`, `list(ctx, query)`, `late(ctx, query)` |
| `ReportsService` | crm | `enquiries(ctx, month?)` |
| `LeaveService` | hr | `request(ctx, dto)`, `approve(ctx, id, dto)`, `refuse(ctx, id, dto)`, `cancel(ctx, id)`, `get(ctx, id)`, `list(ctx, query)`, `balance(ctx, employeeId, year)` |
| `AttendanceService` | hr | `checkIn(ctx)`, `checkOut(ctx)`, `list(ctx, query)`, `missingCheckOuts(ctx, query)` |
| `RosterService` | hr | `week(ctx, sunday)`, `add(ctx, dto)`, `remove(ctx, id)`, `removeForLeave(tx, leave, actorId)` |
| `StallService` | hr | `pickOwner(tx, customerType)` returning an employee id or null |

`onLeaveApproved` needs the leave row as saved by the approval, with `decided_by`. `assign` and `setWaiting` answer with the order as the API shows it: `{ enquiry_id, title, customer_name }`, and `to_name` for a move. Neither checks eligibility; the caller has done that. `assign` takes `followUp: 'next_working_day'` for an automatic move, or `'keep_date'` for a change by hand.
