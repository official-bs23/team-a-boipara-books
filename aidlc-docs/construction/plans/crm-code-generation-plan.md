# Code Generation Plan: crm

This plan is the single source of truth for generating the crm unit (Sefat). Application code goes in `api/`, `web/`, `e2e/`, `docs/api/` and root build files, never in `aidlc-docs/`. Tick each box in the same commit as the work.

## Unit context

- **Stories:** A1, A2, A3, A4, A5, B1, B2, B3, F7, G3.
- **Depends on:** the core skeleton; `StallService.pickOwner` from hr, which returns `null` until hr is merged.
- **Gives to others:** enquiries and follow-ups for the joined tests and the screens.
- **Tables written:** `customers`, `contacts`, `enquiries` (stage and value; the owner only through `OwnershipService`), `follow_ups`, `notifications.read_at`.
- **Folders:** `api/src/customers`, `api/src/enquiries`, `api/src/reports`, `api/src/notifications` (list and read), and their tests.
- **Conventions:** the ten rules AD-1 to AD-10 in `application-design.md`; test names exactly as in `stories.md`; small commits typed feat, fix, refactor, docs, test or chore, under the member's own account, with no AI co-author.

## Steps

- [ ] Step 1: Read the employees module and copy its shape; run `make test` before changing anything
- [ ] Step 2: Customers: create, edit, get, list with Bangla search, filter and paging (A1, A2)
- [ ] Step 3: Contacts and the customer history, newest first (A2)
- [ ] Step 4: `stage.rules.ts`: allowed changes, value and lost-reason checks; unit and property-based tests (A4)
- [ ] Step 5: Enquiries: create with the first follow-up, get, list with filters and sorting, own records only (A3, A5)
- [ ] Step 6: Book fair source: owner from `StallService.pickOwner`, or waiting with a notice; hr tests the choice (F5 support)
- [ ] Step 7: Stage changes, closing the follow-up on won or lost (A4)
- [ ] Step 8: Follow-ups: complete with the next date, list, late list with waiting orders (B1, B2)
- [ ] Step 9: Change of owner by hand (F7), and the enquiry history view
- [ ] Step 10: `report.rules.ts` and the monthly report with the manager, Unowned and team rows (B3; its print view is in the web plan)
- [ ] Step 11: Notices: own list, unread count, mark read (G3)
- [ ] Step 12: OpenAPI examples for every operation; export; Redocly clean
- [ ] Step 13: `make lint` and `make test`; code summary in `aidlc-docs/construction/crm/code/code-summary.md`; pull request
- [ ] Step 14: QA documents in `aidlc-docs/construction/qa/`: test plan, test cases, exploratory and role-access results, bugs, sign-off and `uat.md`
