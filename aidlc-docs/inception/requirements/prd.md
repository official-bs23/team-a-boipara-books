# Product Requirements Document (PRD)

BMAD agent: PM

## Product overview

Boipara Books is the shop's one place for customers, enquiries and people. A salesperson opens it in the morning, checks in, and sees the follow-ups due today. The manager approves leave and, in the same click, sees that the salesperson's open orders have moved to a colleague at work. At the book fair, an enquiry typed at the stall lands with whoever is on the stall shift. The owner is told when nobody can take an order, and sees each salesperson's month at a glance.

It is a web app backed by a REST API and a PostgreSQL database, for four roles, in English and Bangla.

## Target users

| Persona | Role | Main jobs | Device |
|---|---|---|---|
| Shop owner | owner | See waiting orders and results, manage employees, approve the manager's leave, and anyone's when the manager is away | Laptop at the counter, phone at home |
| Manager | manager | Approve leave, build the weekly roster, chase late follow-ups, read the monthly report | Laptop |
| Salesperson | salesperson | Check in, record enquiries and contacts, complete follow-ups, cover a colleague's orders | Phone and shop PC |
| Staff (cashier, store) | staff | Check in and out, request leave, see their roster | Phone |

Full personas are in `aidlc-docs/inception/user-stories/personas.md`.

## Features

| ID | Feature | Users | Brief | Priority |
|---|---|---|---|---|
| F-1 | Sign-in and role-based home screen | all | 5 | Must |
| F-2 | Employees: add, edit, deactivate, trained-for-schools flag, yearly balance | owner | 5 | Must |
| F-3 | Customers with type, search (English and Bangla) and history | salesperson, manager, owner | 1 | Must |
| F-4 | Enquiries with stages, lost reasons and estimated value in ৳ | salesperson, manager, owner | 2 | Must |
| F-5 | Owner and follow-ups; late follow-up list for the manager | salesperson, manager | 3 | Must |
| F-6 | Monthly report per salesperson, with print view | manager, owner, salesperson (own row) | 4 | Must |
| F-7 | Leave requests, approval, refusal, cancel, working-day balance, leave letter print view | all | 6 | Must |
| F-8 | Check-in and check-out, missing check-out list | all | 7 | Must |
| F-9 | Weekly roster with shop and book fair stall, overlap and leave checks | manager, owner (edit); all (view own) | 8 | Must |
| F-10 | Move open orders on leave approval to a trained, checked-in colleague | system, manager | 9 | Must |
| F-11 | Book fair stall enquiries routed to the person at the stall | salesperson, system | 10 | Must |
| F-12 | Waiting orders without an owner, moved at the next eligible check-in, including orders still held by someone who is on leave today | system, owner | 11 | Must |
| F-13 | Owner history kept after a leave cancel; change history per enquiry | manager, owner | 12 | Must |
| F-14 | In-app notices with an unread bell | all | 9, 10, 11 | Must |
| F-15 | Bangla label switch | all | Common rules | Should |

## User experience principles

1. **Today first.** Each role's home shows what needs action now: follow-ups due, leave to approve, orders waiting.
2. **One click, whole story.** Approving leave shows what moved, to whom, and what is waiting, on the same screen.
3. **Plain words, real labels.** Labels name the thing ("Next follow-up"), errors say what to fix and sit next to the field.
4. **Phone ready.** Every screen works at 360 px wide with 44 px touch targets; tables become cards.
5. **Keyboard ready.** Everything is reachable by Tab, with a visible focus ring; Esc closes dialogs.
6. **Bangla throughout.** Bangla names display, search and print correctly; main labels switch to Bangla.
7. **Honest money and time.** Amounts always show ৳ with Bangladeshi grouping; dates always show in Dhaka time.
8. **Calm design.** One type scale, one colour palette with AA contrast, one icon set; no filler text, gradients or emoji icons.

## Trade-offs

- **Orders move at approval, not at the start of the leave.** The customer gains time; the salesperson loses the order even if the leave is weeks away. Orders taken after approval are caught at the first check-in of the leave.
- **Fair share over continuity.** Counting open orders spreads the work but may split one customer's orders between colleagues.
- **The cap protects people, not speed.** Above 15 open orders the manager decides, which can be slower than handing the order to a busy colleague.
- **If time runs short,** the "Should" feature F-15 goes first. No "Must" feature is cut.

## How we know it works

The measures SM-1 to SM-7 are in the BRD. One counter-measure keeps them honest: orders held by the manager because of the cap should stay near zero; a rising number means the cap or the team is too small.

## Out of scope

Hiring, performance reviews, payroll, half-day leave, monthly hours reports, point of sale, stock, the online shop, accounting, public holidays, several leave types, email or SMS notices.

## Release criteria

- Every acceptance criterion and edge case has a named test, and all tests pass on a fresh clone with `make install && make test`.
- Coverage: API at least 80%, web at least 65%; linters at 0 errors and 0 warnings; no high or critical vulnerability.
- `docker compose up` on a fresh clone starts the app with seed data so both demo stories work at once.
- The January story and the book fair story pass in Playwright.
- QA sign-off and UAT recorded in `aidlc-docs/construction/qa/`.
- README, SUBMISSION.md, OpenAPI, Postman files, deployment plan and the presentation PDF are committed before 23:00 on 23 December 2026 (Dhaka).
