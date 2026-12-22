# Requirements Clarification Questions

Project: Boipara Books (project-1), Team A.

Please answer every question by putting a letter after its [Answer]: tag. Choose X and describe your answer if no option fits.

The recommended option is already filled in for each question, based on the brief, the common instructions and the team plan. Confirm them or change any letter before requirements are written.

## Question 1
What is an "open order" in requirements 9, 11 and 12?

A) An enquiry in the new or quotation stage. The brief uses "order" and "enquiry" for the same thing (the January school order was an enquiry that was never won), so the reassignment moves open enquiries; won and lost enquiries never move

B) Only enquiries in the quotation stage

C) Won enquiries that are not yet delivered

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 2
Which stage changes are allowed for an enquiry?

A) new to quotation; quotation to won; new or quotation to lost (a reason is required); won and lost are final. A quotation stage needs an estimated value in taka

B) Any stage to any other stage, including reopening won or lost

C) As A, and also new straight to won (for small walk-in orders)

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 3
How is the reason for a lost enquiry recorded?

A) A required reason from a fixed list (price, bought elsewhere, no response, item not available, other), plus a note that is required when the reason is other

B) A free-text note only

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 4
What does a customer's history show?

A) Every enquiry of the customer with its stage and value, and every contact (call, visit, email, book fair) logged by staff with its date, person and note, newest first

B) Only the enquiries

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 5
How do follow-ups work?

A) Each open enquiry always has exactly one pending follow-up with a due date (a working day in Dhaka time). Completing it records an outcome note and, while the enquiry stays open, requires the next follow-up date in the same action. Winning or losing an enquiry closes its pending follow-up

B) Follow-ups are optional reminders, any number per enquiry

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 6
When is a follow-up "two working days late" (requirement 3)?

A) When at least 2 working days (Friday and Saturday not counted) have passed in Dhaka time since its due date and it is still pending. Example: due Thursday 17 December, listed for the manager from Monday 21 December (Sunday is 1 day late, Monday is 2)

B) When 48 hours have passed since the due date

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 7
What does the monthly report (requirement 4) show?

A) For a Dhaka calendar month and each salesperson: enquiries won in that month (count and value in taka), lost in that month (count, with reasons), and open at the end of the month (or now, for the current month), plus a team total row. Manager and owner see everyone; a salesperson sees only their own row. It has a print view

B) Only counts, no values

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 8
How is money stored and shown?

A) Stored as whole taka in integer columns (no floats), shown with the taka sign and Bangladeshi grouping, for example ৳ 1,20,000

B) Stored with paisa (two decimals), shown as ৳ 1,20,000.00

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 9
Who may own an enquiry?

A) Only an active salesperson. A school customer's enquiry may only move (by the leave rule, at a check-in, from the book fair stall, or by hand) to a salesperson trained for school accounts, as the brief says; the salesperson who creates an enquiry owns it. A salesperson on approved leave today cannot be given an enquiry (409)

B) Any employee

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 10
How many open orders may one person hold before the next one goes to the manager instead ("You decide")?

A) 15 open enquiries, kept as a setting the owner can change. With 2 salespeople and term-time school orders, 15 is about a week of follow-ups for one person; above that the next order goes to the manager to decide, so nobody is buried while covering for a colleague

B) 10

C) 25

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 11
When a salesperson's leave is approved, when do their open orders move?

A) At the moment of approval, in the same transaction, even if the leave starts later, so that the school is never left waiting (the January story)

B) At the start of the leave

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 12
Who is an eligible colleague for a moved order, and how is one chosen?

A) An active salesperson other than the person on leave, checked in now (a check-in today, Dhaka date, with no check-out), not on approved leave today, below the open orders cap, and trained for school accounts if the customer is a school. Orders are moved one at a time, oldest follow-up first, and the open orders count is recounted after each one; the colleague with the fewest open orders wins, and a tie goes to the one who checked in earliest today. If eligible colleagues exist but all are at the cap, the order goes to the manager. If nobody eligible is checked in, the order waits without an owner (requirement 11)

B) The colleague with the fewest open orders, whether checked in or not

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 13
What does the colleague get for each moved order?

A) An in-app notice naming the customer and the enquiry, and a new pending follow-up due the next working day after the move (Dhaka time). The previous owner's pending follow-up is closed as moved

B) Only an in-app notice

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 14
How do waiting orders (no eligible colleague) move later (requirement 11)?

A) They are listed for the owner and the manager as Unowned, and the owner gets one in-app notice per approval that left orders waiting. At each check-in, the waiting orders that the person checking in is eligible for move to them, oldest first, up to the cap, with a notice and a next-working-day follow-up each; any left stay waiting. All of it happens in the check-in transaction

B) The owner assigns waiting orders by hand

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 15
What happens when leave is cancelled after the orders moved (requirement 12)?

A) The orders stay with the colleague. Every change of owner is kept in enquiry_owner_history with the old owner, the new owner, the reason (leave approved, waiting, check-in, by hand, book fair), who did it and when; the enquiry page shows this history

B) The orders go back to the original salesperson

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 16
How does a book fair enquiry find its owner (requirement 10)?

A) An enquiry created with source "book fair stall" goes to a salesperson rostered at the stall at that moment (Dhaka time) who is checked in and below the cap (trained if the customer is a school); if several, the one with the fewest open orders. If nobody fits, it waits without an owner like requirement 11, and the owner gets an in-app notice. Its first follow-up is due the next working day

B) To whoever entered it

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 17
How are leave days and balances counted?

A) One leave type (annual) with a yearly balance per employee for each calendar year (default 20 working days, set by the owner). A request counts only working days (Friday and Saturday not counted). A request is refused (422) if its days exceed the balance minus approved and pending days; approval checks again. A request may not cross a calendar year, overlap the person's own pending or approved leave, or start in the past. Public holidays are out of scope and written in the SRS

B) Several leave types (casual, sick, earned), each with its own balance

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 18
Who approves and who may cancel leave?

A) The manager approves or refuses requests from salespeople and staff; the owner approves the manager's requests; nobody approves their own. The requester can cancel a pending request, or an approved one before its last day; the approver can cancel too. Days not taken return to the balance. Only approved leave counts; pending, refused or cancelled leave never makes a person absent

B) Only the owner approves all leave

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 19
How do check-in and check-out work?

A) One check-in and one check-out per person per Dhaka day. A second check-in is 409, a check-out without a check-in is 409, and a person on approved leave today cannot check in (409). A day left without a check-out is shown to the manager as missing check-out and does not count as checked in on later days

B) Many check-ins per day

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 20
What is a roster entry, and what does the weekly roster look like?

A) An entry has a person, a date, a start and an end time (in 30-minute steps, Dhaka time) and a place (shop or book fair stall). The manager and the owner create and remove entries. GET /roster?week= takes the Sunday that starts the week (for example 2026-12-20) and shows Sunday to Saturday; weekend days can be rostered for the book fair. An entry is refused (409) if it overlaps another entry of the same person, or falls on a day of their approved leave

B) Fixed morning and evening shifts only

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 21
What is "the team" for record visibility?

A) Boipara has one team led by the manager. Salesperson and staff see only their own records (enquiries, follow-ups, leave, attendance, roster); a manager sees everyone except the owner's own leave; the owner sees everything. Customers are shared by salespeople, manager and owner; staff have no CRM access. Someone else's record answers 404; a wrong role for an action answers 403; no sign-in answers 401

B) Every employee sees everything

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 22
Who manages employees and logins?

A) The owner adds, edits and deactivates employees (department, role, login email, trained-for-schools flag, yearly balance). Passwords are hashed; a deactivated employee cannot sign in and never receives orders

B) The manager manages employees too

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 23
Which Bangla support is needed from saving to printing?

A) Names, customer details, notes and search work in Bangla and English (UTF-8, search ignores case and matches Bangla text). The app prints two things from print views with an embedded Bangla font (Noto Sans Bengali): the monthly report and a leave approval letter. Screen labels are in English with a Bangla language switch for the main labels

B) As A without the language switch

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 24
Which in-app notices exist, and how are they read?

A) Order moved to you, book fair enquiry for you, orders waiting without an owner (owner), leave approved or refused (requester), new leave request (approver). A bell shows the unread count; a notice can be marked read; no email or SMS

B) Only the two notices named in the brief

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 25
Which lists are paged, sorted and filtered?

A) Customers (search by name or phone, filter by type), enquiries (filter by stage, owner, customer, source; sort by next follow-up or created date), late follow-ups, leave requests (filter by status, person), attendance (by date), notifications. All pages are 20 by default, at most 100, with page and pageSize parameters

B) Only enquiries and customers

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 26
Which stack is used?

A) api/: TypeScript, NestJS 11, Drizzle, PostgreSQL 17; web/: React with Vite; e2e/: Playwright. Node version pinned in .nvmrc and package engines, tested on Node 20 and 22 in CI

B) Another permitted stack

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 27
How does sign-in work?

A) Email and password (argon2id hashes), a short-lived JWT access token and a rotating refresh token; every route checked on the server by role and record ownership

B) Sessions with cookies

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 28
How must the tests and the app run for the checker?

A) On a fresh clone with no .env: make install, then make test runs unit and API tests on in-process PostgreSQL (PGlite) with coverage of 80% or more, web tests with 65% or more, and Playwright tests whose config starts the app; docker compose up starts database, API and web with health checks, migrations and seed data, needing no .env. CI runs lint and tests on every push

B) Tests against a PostgreSQL container

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 29
What seed data is loaded so both demo stories work at once?

A) Owner, manager, 3 salespeople (Nusrat, not trained, who goes on leave in the demo and holds the school's open order for 300 class-six textbooks; Rahim, trained for schools; Tanvir, not trained, with fewer open orders, so the demo shows the school order skipping him and Nusrat's other orders going to him), 3 cashiers and 2 store staff with role staff, 5 customers (2 schools, 1 shop, 2 people, some with Bangla names), this week's roster with a book fair stall shift for Rahim, and leave balances. The brief's shop has 2 sales staff; the third is invented so the trained-for-schools rule can be seen. Demo password documented in the README

B) Only the users

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 30: Security Extensions
Should security extension rules be enforced for this project?

A) Yes — enforce all SECURITY rules as blocking constraints (recommended for production-grade applications)

B) No — skip all SECURITY rules (suitable for PoCs, prototypes, and experimental projects)

X) Other (please describe after [Answer]: tag below)

[Answer]: A (rules about cloud infrastructure are marked N/A because the project runs with docker compose)

## Question 31: Resiliency Extensions
Should the resiliency baseline be applied to this project?

**What this extension is.** Enabling it applies a set of **directional, design-time best practices** for building resilient systems, derived from the **AWS Well-Architected Framework (Reliability Pillar)** and resilience-review guidance. It steers requirements, design, and code toward fault tolerance, high availability, observability, and recoverability — covering 15 practice areas across business goals, change management, observability, high availability, disaster recovery, and continuous improvement.

**What this extension is NOT.** Enabling it does **not** make your workload production-ready, nor does it certify or guarantee any availability, RTO, or RPO target. It is a **starting point** that scaffolds good resiliency decisions early — it is not a substitute for a formal **AWS Well-Architected Review** of the built system.

Treat the output as a well-grounded **first draft of your resiliency posture** to build on and validate — not a finished, production-certified result.

A) Yes — apply the resiliency baseline as directional best practices and design-time guidance (recommended for business-critical workloads, as an informed starting point that you can validate and harden before go-live)

B) No — skip the resiliency baseline (suitable for PoCs, prototypes, and experimental projects where rapid iteration matters more than reliability)

X) Other (please describe after [Answer]: tag below)

[Answer]: B (the brief's reliability need, reassignment in one transaction, is covered by Questions 11 to 14; backup, restore and monitoring are covered in the deployment plan)

## Question 32: Property-Based Testing Extension
Should property-based testing (PBT) rules be enforced for this project?

A) Yes — enforce all PBT rules as blocking constraints (recommended for projects with business logic, data transformations, serialization, or stateful components)

B) Partial — enforce PBT rules only for pure functions and serialization round-trips (suitable for projects with limited algorithmic complexity)

C) No — skip all PBT rules (suitable for simple CRUD applications, UI-only projects, or thin integration layers with no significant business logic)

X) Other (please describe after [Answer]: tag below)

[Answer]: B (working-day counting, the late follow-up rule, the stage flow, the colleague choice, roster overlap and taka formatting are pure functions)
