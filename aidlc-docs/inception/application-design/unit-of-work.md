# Units of work

BMAD agent: Architect

Four units, one application, one repository. A unit is a set of folders with one owner.

| Unit | Owner | Stories | Folders |
|---|---|---|---|
| core | Sazzad | C1, C2, C3, F1, F2, F3, F4, F6, G1, G2, G5 | `api/src/common`, `config`, `database`, `auth`, `employees`, `reassignment`, `audit`, `notifications` (sending), `health`, `openapi`; root build files; `.github/` |
| crm | Sefat | A1, A2, A3, A4, A5, B1, B2, B3, F7, G3 | `api/src/customers`, `enquiries`, `reports`, `notifications` (list and read) |
| hr | Mostafiz | D1, D2, D3, D4, E1, E2, E3, F5 | `api/src/leave`, `attendance`, `roster` |
| web | Sharif | D5, G4 and the screens of every story | `web/`, `e2e/` |

Mafi is on leave on 22 and 23 December and owns no unit.

## Code organisation

```text
api/src/{module}/        controller, service, dto, *.rules.ts, module
api/tests/unit/          pure rules, including property-based tests
api/tests/api/           one file per module, against PGlite
web/src/features/{area}/ pages and their tests
web/src/ui/              shared components
e2e/tests/               browser flows
docs/api/                openapi.yaml, postman/
```

## How each unit is finished

A unit is done when its stories' acceptance criteria all have a passing test with the agreed name, `make lint` and `make test` pass, its OpenAPI operations have examples, its plan's boxes are ticked, and its pull request is merged into `main`.
