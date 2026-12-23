# Build and Test Summary

BMAD agent: Dev

Results of 23 December 2026, on a fresh clone without a `.env` file.

| Check | Command | Result |
|---|---|---|
| Install | `make install` | Works on a new clone |
| Unit and API tests | `make test-api` | 304 of 304 pass, 98.9% of the lines covered (goal 80%) |
| Screen tests | `make test-web` | 69 of 69 pass, 91.5% of the lines covered (goal 65%) |
| Browser tests | `make test-e2e` | 31 of 31 pass, with an accessibility audit of the main pages (WCAG 2.2 AA) |
| Lint, styles, API document, copy-paste | `make lint` | 0 errors, 0 warnings |
| Known weaknesses in packages | `npm audit` in `api/`, `web/` and `e2e/` | 0 |
| Secrets in the files and the history | gitleaks | None found |
| Whole system in Docker | `docker compose up --build` | Starts and answers; the pipeline repeats it on every pull request |

The pipeline in `.github/workflows/ci.yml` runs lint and all tests on Node 20 and 22 and starts the Docker images. A change reaches `main` only when all three are green and a teammate has approved it.

## Where to read more

- How to build and run each kind of test: the other files of this folder
- Manual cases, role checks, bugs and the owner's acceptance: `aidlc-docs/construction/qa/`
- What was not checked: `aidlc-docs/construction/qa/qa-signoff.md`
- How to bring the system to a server: `aidlc-docs/operations/deployment-plan.md`
