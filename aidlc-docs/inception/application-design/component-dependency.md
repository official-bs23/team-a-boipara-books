# Component dependencies

BMAD agent: Architect

## Dependency matrix

A row depends on the columns marked ✓. Every module also uses `common` and `database`, and every controller uses the `auth` guards. There are no cycles.

| | audit | notifications | reassignment | roster | customers |
|---|---|---|---|---|---|
| auth | | | | | |
| audit | | | | | |
| notifications | | | | | |
| reassignment | ✓ | ✓ | | | |
| employees | ✓ | | ✓ | | |
| customers | ✓ | | | | |
| roster | ✓ | | ✓ | | |
| attendance | ✓ | | ✓ | | |
| leave | ✓ | ✓ | ✓ | ✓ | |
| enquiries | ✓ | ✓ | ✓ | ✓ | ✓ |
| reports | | | | | |

`reassignment` reads the cap and the leave and attendance rows from the database itself, not through `employees`, `leave` or `attendance`. That keeps the arrows pointing one way.

## Communication patterns

- **Web to API:** JSON over HTTP; one refresh attempt on 401; the notice bell asks every 30 seconds.
- **Inside the API:** direct method calls. A method that takes `tx` joins the caller's transaction and never opens its own.
- **API to database:** Drizzle queries; one transaction per change.

## Data flow

- **Leave approval:** see the sequence diagram in `architecture.md`.
- **Book fair enquiry:** web → `EnquiriesService.create` → `StallService.pickOwner` (shift covers now, checked in, eligible, below the cap) → owner found: saved with a follow-up due the next working day and a notice; nobody found: saved as waiting with a notice to the shop owner.
- **Check-in:** web → `AttendanceService.checkIn` → `ReassignmentService.onCheckIn` → waiting orders move → the response lists what moved, and the Today page shows it.
