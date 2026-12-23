# Code Generation Plan: hr

This plan is the single source of truth for generating the hr unit (Mostafiz). Application code goes in `api/`, `web/`, `e2e/`, `docs/api/` and root build files, never in `aidlc-docs/`. Tick each box in the same commit as the work.

## Unit context

- **Stories:** D1, D2, D3, D4, E1, E2, E3, F5.
- **Depends on:** the core skeleton; `ReassignmentService`, which returns empty results until core finishes it.
- **Gives to others:** `RosterService.removeForLeave` (used by leave) and `StallService.pickOwner` (used by crm).
- **Tables written:** `leave_requests`, `attendance`, `roster_entries`.
- **Folders:** `api/src/leave`, `api/src/attendance`, `api/src/roster`, and their tests.
- **Conventions:** the ten rules AD-1 to AD-10 in `application-design.md`; test names exactly as in `stories.md`; small commits typed feat, fix, refactor, docs, test or chore, under the member's own account, with no AI co-author.

## Steps

- [x] Step 1: Read the employees module and copy its shape; run `make test` before changing anything
- [x] Step 2: `leave.rules.ts`: request checks, remaining days, days taken; unit and property-based tests (D1, D3)
- [x] Step 3: Leave requests: create with a notice to the approver, get, list, balance; own records only (D1)
- [x] Step 4: Roster: weekly view, add, remove, refusals for overlap, leave and a past date (E3)
- [x] Step 5: Approve and refuse: approver check, balance check again, removed shifts, call to `onLeaveApproved`, notice, history (D2)
- [x] Step 6: Cancel before and during the leave, by the requester or an approver, with a notice to the other side (D3)
- [x] Step 7: Attendance: check in with the call to `onCheckIn`, check out, list by date, missing check-outs; weekends and days without a shift are accepted (E1, E2)
- [ ] Step 8: Only approved leave counts, across attendance and roster; the case with orders is tested with core (D4)
- [ ] Step 9: `stall.rules.ts` and `StallService.pickOwner`: shift covers now, checked in, eligible, below the cap (F5)
- [ ] Step 10: OpenAPI examples for every operation; export; Redocly clean
- [ ] Step 11: `make lint` and `make test`; code summary in `aidlc-docs/construction/hr/code/code-summary.md`; pull request
- [ ] Step 12: Postman collection and local, staging and production environments in `docs/api/postman/`, without secrets; `aidlc-docs/operations/deployment-plan.md`
