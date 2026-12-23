# Code Generation Plan: web

This plan is the single source of truth for generating the web unit (Sharif). Application code goes in `api/`, `web/`, `e2e/`, `docs/api/` and root build files, never in `aidlc-docs/`. Tick each box in the same commit as the work.

## Unit context

- **Stories:** D5, G4, and the screens of every other story (see `unit-of-work-story-map.md`).
- **Depends on:** the web shell from core; the endpoints of core, crm and hr. Until an endpoint is merged, build against mock answers that follow the API outline.
- **Folders:** `web/`, `e2e/`.
- **Stack:** React, React Router, Vite, Vitest, Testing Library, plain CSS with the design tokens; Playwright.
- **Conventions:** the ten rules AD-1 to AD-10 in `application-design.md`; test names exactly as in `stories.md`; small commits typed feat, fix, refactor, docs, test or chore, under the member's own account, with no AI co-author.

## Steps

- [ ] Step 1: Read the web shell and the finished Employees and Settings pages (C1, C2, C3); run `make test` before changing anything
- [x] Step 2: Finish `ui/`: table that turns into cards, dialog with focus handling, pager, empty, loading and error states
- [x] Step 3: Customers and the customer history (A1, A2)
- [x] Step 4: Enquiries, new enquiry, and the enquiry page with stage steps, follow-up, owner history and change of owner (A3, A4, A5, B1, F6, F7)
- [x] Step 5: Late and unowned page (B2, F3)
- [x] Step 6: Monthly report with its print view in Bangla (B3)
- [x] Step 7: Leave, working days shown before sending, and Leave to approve with what moved and what waits (D1, D2, D3, F1)
- [x] Step 8: Leave letter print view (D5)
- [x] Step 9: Attendance and the weekly roster with stall shifts (E1, E2, E3)
- [x] Step 10: Today page per role, and the notice bell (F4, G3)
- [x] Step 11: Bangla labels, phone layout at 360 px, keyboard use, contrast (G4)
- [x] Step 12: Component tests for every page; web coverage 65% or more
- [x] Step 13: Browser tests: January story, waiting order at check-in, book fair story, a salesperson's day, access, phone and keyboard (every criterion marked browser)
- [ ] Step 14: `make lint` and `make test`; code summary in `aidlc-docs/construction/web/code/code-summary.md`; pull request; screenshots for the slides
