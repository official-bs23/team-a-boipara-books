# Code Summary: core

The core unit covers stories C1 to C3, F1 to F4, F6, G1, G2 and G5. It gives the other units their shared base, and it holds the main rule of the product: an open order is never left with someone who is away.

| Part | Code | What it does | Tests |
|---|---|---|---|
| Shared code | `api/src/common/`, `config/` | Dhaka clock and working days, taka, paging, validation, problem+json errors, logs without personal data | `common.spec.ts`, `properties.spec.ts`, `platform.api.spec.ts` |
| Database | `api/src/database/` | Schema with checks and constraints, migrations, transactions with retry, demo data | `database.api.spec.ts`, `seed.api.spec.ts` |
| Sign-in and roles | `api/src/auth/` | Access token, refresh token in a cookie, sign-in limit, `@Roles()` | `auth.api.spec.ts` |
| Employees and settings | `api/src/employees/` | Create, edit and deactivate people; the cap on open orders | `employees.api.spec.ts` |
| Reassignment | `api/src/reassignment/` | Moves orders on approved leave and at check-in; the list of unowned orders | `colleague.rules.spec.ts`, `reassignment.api.spec.ts`, `reassignment-contracts.api.spec.ts` |
| History | `api/src/audit/` | One row per key change; the database refuses to edit or delete it | `joined-stories.api.spec.ts`, `database.api.spec.ts` |
| API document | `api/src/openapi/` | Swagger UI at `/api/docs` and `docs/api/openapi.yaml` | `openapi.api.spec.ts` |
| All units together | | A school order from the call to the sale, a waiting order, two approvals at once | `joined-stories.api.spec.ts` |

## Points to know
- **Who takes an order.** `pickColleague` is a pure function: fewest open orders first, then the earliest check-in. School orders go only to someone trained for them. When everyone suitable is at the cap, the manager takes the order. When nobody suitable is at work, it waits.
- **One transaction.** A leave approval and all its moves are saved together or not at all, with the follow-up, notice and history of each order.
- **Check-in.** Every check-in first releases orders still held by someone on leave today. Then the person who arrived takes the waiting orders they are suited for, oldest first, up to the cap.
- **Locks (AD-4).** Employees by id, then the leave request, then enquiries by id. The same order everywhere avoids deadlocks.
- **Deactivating someone.** It is refused while they hold open orders. Otherwise it ends their sessions, removes their coming shifts and cancels their pending leave in one transaction.
