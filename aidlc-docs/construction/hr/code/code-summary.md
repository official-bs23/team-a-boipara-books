# Code Summary: hr

The hr unit covers stories D1 to D4, E1 to E3 and F5. Its screens and the leave letter (D5) are in the web unit.

| Part | Code | What it does | Tests |
|---|---|---|---|
| Leave requests | `api/src/leave/` | Ask, list, balance, approve, refuse, cancel | `leave.api.spec.ts`, `leave-decisions.api.spec.ts`, `leave-cancel.api.spec.ts`, `leave.rules.spec.ts` |
| Attendance | `api/src/attendance/` | Check in, check out, list one day, missing check-outs | `attendance.api.spec.ts` |
| Roster | `api/src/roster/roster.*` | One week, add and remove a shift | `roster.api.spec.ts`, `roster.rules.spec.ts` |
| Book fair stall | `api/src/roster/stall.*` | Who takes an enquiry from the stall | `stall.api.spec.ts`, `stall.rules.spec.ts` |
| Only approved leave counts | leave, attendance and roster together | No code of its own | `only-approved-leave.api.spec.ts` |
| Postman files | `docs/api/postman/` | Every endpoint, three environments | `postman.spec.ts` |

## Points to know
- **One transaction.** Approving leave saves the decision, removes the shifts on those days and calls `ReassignmentService.onLeaveApproved`. Checking in calls `onCheckIn`. If moving the orders fails, nothing is saved.
- **Locks (AD-4).** Every decision about leave locks the person first, then the request. On PostgreSQL, 40 rounds of refuse and cancel at the same moment gave no deadlock.
- **Balance.** Pending and approved days both count when someone asks. An approval checks the approved days again. Cancelling part way gives back only the days not taken.
- **Cancelling** does not bring back shifts or orders (D3). The other side gets a notice.
- **Weekends.** A check-in works on any day, with or without a shift (D-28), because the book fair runs on Friday and Saturday.
- **The stall.** The turn is the same as for a moved order (`pickColleague`), but the manager never steps in: with everyone at the cap, the enquiry waits (D-15). A shift does not count at its end time.
- **Privacy.** The change history keeps ids, dates and days, never the reason or the note of a leave request.
