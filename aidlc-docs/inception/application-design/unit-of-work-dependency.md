# Unit dependencies

BMAD agent: Architect

A row needs something from the columns marked ✓.

| | core | crm | hr | web |
|---|---|---|---|---|
| core | | | | |
| crm | ✓ | | ✓ | |
| hr | ✓ | | | |
| web | ✓ | ✓ | ✓ | |

## Contracts: present in the skeleton from the first day

| Contract | Given by | Used by | Until it is finished |
|---|---|---|---|
| Full database schema and seed data | core | all | Finished in the skeleton |
| `Clock`, working days, `AppError`, paging, guards, `Ctx`, `inTransaction` | core | crm, hr | Finished in the skeleton |
| `AuditService.record`, `NotificationsService.notify` | core | crm, hr | Finished in the skeleton |
| `PresenceService`, `OwnershipService` | core | crm, hr | Finished in the skeleton |
| `ReassignmentService.onLeaveApproved(tx, leave)`, `onCheckIn(tx, attendance)` | core | hr | Return `{ moved: [], waiting: [] }`, so leave and attendance can be built and tested |
| `StallService.pickOwner(tx, customerType)` | hr | crm | Returns `null`, so a book fair enquiry waits |
| Test helpers: app on PGlite with a fixed clock, sign-in per role, builders for rows | core | crm, hr | Finished in the skeleton |
| `docs/api/openapi.yaml` | each unit | web | Web follows the API outline and uses mock answers until the endpoint is merged |

## Order

1. core skeleton, with employees as the finished example.
2. crm, hr and web side by side; core finishes the reassignment.
3. Joined tests in `api/tests/api/reassignment` and the browser flows, once leave, attendance, roster and enquiries are merged.
