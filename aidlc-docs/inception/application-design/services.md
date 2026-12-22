# Services

BMAD agent: Architect

Controllers only check the shape of the input and call one service method. A service method that changes data opens one transaction and does everything in it: read and lock, apply the pure rules, save, add history, add notices.

## Transactions that cross modules

| Action | Service | Steps in one transaction |
|---|---|---|
| Approve leave | `LeaveService.approve` | Lock the salespeople and the requester; lock the request; check the approver, the last day and the balance; set approved; `RosterService.removeForLeave`; for a salesperson, `ReassignmentService.onLeaveApproved`; notice to the requester; history |
| Cancel leave | `LeaveService.cancel` | Lock the requester; lock the request; check that the caller is the requester or may approve it, the status and the last day; set cancelled and the days taken; notice to the other side; history |
| Check in | `AttendanceService.checkIn` | Lock the salespeople and the caller; refuse on leave or a second check-in; save; `ReassignmentService.onCheckIn` |
| Record an enquiry | `EnquiriesService.create` | For `book_fair`, lock the salespeople; save the enquiry; owner is the caller, or for `book_fair` the result of `StallService.pickOwner`, or waiting; first follow-up; owner history; notices |
| Change an owner by hand | `EnquiriesService.changeOwner` | Lock the target; check eligibility; `OwnershipService.assign` with `keep_date` |
| Change a stage | `EnquiriesService.changeStage` | Lock the enquiry; `nextStage`; save; close the pending follow-up when won or lost; history |
| Complete a follow-up | `FollowUpsService.complete` | Lock the enquiry; close the follow-up; add the next one |
| Deactivate an employee | `EmployeesService.deactivate` | Lock the employee; refuse if `OwnershipService.openCount` is above 0; save; revoke refresh tokens; history |

## What `onLeaveApproved` does

1. Read the person's open enquiries, oldest pending follow-up first, then by id, and lock them.
2. Read the candidates: active salespeople other than this person, checked in now, not on approved leave today, with their open counts.
3. For each enquiry call `pickColleague`, then `assign` or `setWaiting`, and add 1 to the chosen person's count.
4. If any wait, send the shop owner one notice that lists them.

## What `onCheckIn` does

1. Open enquiries whose owner is on approved leave today become waiting (reason `owner_on_leave`).
2. If the person checking in is a salesperson, waiting enquiries they are eligible for move to them, oldest first, up to the cap (reason `check_in`).
3. The rest keep waiting. The shop owner gets one notice that lists those taken from someone on leave which nobody took in step 2.

## Reading data

Every list and detail query takes the caller context. For a salesperson or staff member the query itself carries the owner filter, so a colleague's record is simply not found (404). Role guards answer 403 before the service runs.
