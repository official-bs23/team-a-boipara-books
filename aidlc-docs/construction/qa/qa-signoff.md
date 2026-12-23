# QA sign-off

BMAD agent: Dev

This page says what we tested, what we found and whether Boipara Books is ready to hand in. The details are in the other files of this folder.

## Result

**Ready to hand in.** No critical, high or medium bug is open. An open order never stayed with someone who was away in any test, also not when two people acted at the same moment.

## Numbers of 23 December 2026

| Check | Result |
|---|---|
| Unit and API tests | 303 of 303 pass; 98.9% of the lines are covered (goal 80%) |
| Screen tests | 61 of 61 pass; 90.5% of the lines are covered (goal 65%) |
| Browser tests | 30 of 30 pass, with an accessibility audit of the main pages (WCAG 2.2 AA) |
| Lint | 0 errors, 0 warnings |
| Agreed criteria with an automated test | 161 of 161 |
| Manual test cases | 71 of 71 pass, and again on the final look |
| Role checks | 14 of 14 pass |
| Exploratory sessions | 6 of 6 done |
| Acceptance scenarios | 13 of 13 pass |
| Bugs | 17 found, 17 fixed |

## What the bugs told us

| Severity | Found | Open |
|---|---|---|
| Critical | 1 | 0 |
| High | 1 | 0 |
| Medium | 7 | 0 |
| Low | 8 | 0 |

The critical one (BUG-001) let an order stay with someone who was deactivated at the same moment. It could only be seen on a real PostgreSQL with requests sent together, so exploratory session 1 repeats it by script on PostgreSQL.

## What we did not check

- We did not listen to the pages with a real screen reader. Names, focus and keyboard were checked, and an automatic audit found no problem on 73 page views.
- The manual cases were played in Chromium, on the demo server with its built-in test database. PostgreSQL was used for exploratory session 1, and the pipeline starts the whole app with docker compose. Firefox and Safari were not part of the round.
- Load beyond a shop with ten employees is outside this version.

## Decision

| Question | Answer |
|---|---|
| Can the shop work with it? | Yes, all 13 scenarios of the owner pass |
| Is an accepted risk left? | Only the points under "What we did not check" |
| How we sign | The approval of the pull request with this page |
