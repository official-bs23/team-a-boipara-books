# Security Test Instructions

BMAD agent: Dev

| What | How | Expected |
|---|---|---|
| Known holes in packages | `npm audit` in `api/`, `web/` and `e2e/` | 0 vulnerabilities |
| Sign-in | `auth.api.spec.ts` | 401 without a valid token; a used refresh token ends the session; 429 after too many wrong passwords |
| Roles and own records | The API tests of every module | 403 for the wrong role; 404 for a record of someone else, as if it did not exist |
| Input | The API tests of every module | 422 naming the field; never a stack trace |
| History | `database.api.spec.ts` | The database refuses to edit or delete a history row |
| Logs | `platform.api.spec.ts` | No password, token, name, email or phone number |
| Secrets | `gitleaks git .` over the whole history | No leaks |

`.env` is in `.gitignore`. Only `.env.example` is committed, with values that work on one computer and nowhere else.
