# Unit Test Instructions

BMAD agent: Dev

```bash
cd api && npm run test:unit   # business rules, without a database
cd web && npm test            # components and pages, with coverage
```

- **API:** the business rules are pure functions in `*.rules.ts`: who takes an order, working days and leave balance, roster times, stages and the monthly report. Property-based tests with fast-check try many random cases, for example that a school order never goes to an untrained person.
- **Web:** Vitest and Testing Library render each page with prepared API answers.

Every acceptance criterion in `aidlc-docs/inception/user-stories/stories.md` names its test, and the test has exactly that name.

`npm test` in `api/` fails below 80% coverage, and in `web/` below 65%.
