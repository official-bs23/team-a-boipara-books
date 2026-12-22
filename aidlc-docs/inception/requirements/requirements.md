# Requirements

BMAD agent: Analyst

## Intent

Boipara Books sells books, stationery and gifts in its shop and online. Its biggest orders come from schools that buy textbooks for a whole class each term. Today it keeps everything in notebooks and email, so work held by one person is invisible to everyone else. Two failures show the cost: in January a school's order for 300 class-six textbooks was lost because its salesperson went on leave and nobody knew; at the yearly book fair, schools left their details at the stall and nobody called them back.

The system joins the shop's CRM (customers, enquiries, follow-ups, a monthly report) with its HR records (employees, leave, attendance, a weekly roster) so that an open enquiry always has someone at work responsible for it. It is built from scratch as a REST API with a PostgreSQL database, web screens for four roles, and browser tests. There is no old system to connect to or move data from.

Request type: new project (greenfield). Scope: one system, three parts (`api/`, `web/`, `e2e/`). Complexity: complex, because the reassignment rule crosses the CRM and HR modules and runs inside one transaction on two different events.

## Functional requirements

Numbers in brackets are the brief's requirement numbers. "Q" refers to the answered questions in `requirement-verification-questions.md`.

### FR-1 Customers [1]
- FR-1.1 A customer has a name (English or Bangla), a type (school, shop or person), a phone, an optional email and address, and an optional contact person. When a customer becomes a school, or a salesperson loses the training flag, the present owners keep their open enquiries; the training rule applies at the next move.
- FR-1.2 A customer's page shows its history: every enquiry with its stage, value and owner, and every contact (call, visit, email, book fair) with date, person and note, newest first (Q4).
- FR-1.3 Customers are searched by name or phone in English and Bangla, filtered by type, and paged.
- FR-1.4 Salespeople, the manager and the owner see and edit customers; staff have no CRM access (Q21).

### FR-2 Enquiries and stages [2]
- FR-2.1 An enquiry belongs to one customer, has a title, an estimated value in taka, a source (shop, phone, online, book fair stall), an owner and a stage. A salesperson owns the non-book-fair enquiry they create; when the manager or owner creates one, they select an eligible salesperson (subject to FR-3.5, without the cap), who gets an in-app notice and a history entry with reason created. Every new enquiry starts its owner history. The cap never stops a salesperson from recording an enquiry.
- FR-2.2 Stages are new, quotation, won and lost. Allowed changes: new to quotation, quotation to won, new or quotation to lost. Won and lost are final (Q2).
- FR-2.3 Moving to quotation requires an estimated value above zero; the value can be given or corrected in the same action.
- FR-2.4 Moving to lost requires a reason from a fixed list (price, bought elsewhere, no response, item not available, other); a note is required when the reason is other (Q3).
- FR-2.5 Enquiries are listed with filters for stage, owner, customer and source, sorted by next follow-up date or creation date, and paged.

### FR-3 Owner and follow-ups [3]
- FR-3.1 Every open enquiry (new or quotation) has exactly one pending follow-up with a due date on a working day, and exactly one owner unless it is waiting for one under FR-11 (Q1, Q5). A waiting enquiry keeps its pending follow-up, so it still appears on the late list.
- FR-3.2 Completing a pending follow-up records an outcome note and, while the enquiry stays open, sets the next follow-up date in the same action. Completing a follow-up that is already done, moved or closed is refused (another salesperson's follow-up answers 404 first).
- FR-3.3 Winning or losing an enquiry closes its pending follow-up. The manager or the owner can also win or lose a waiting enquiry; it then has no owner and counts as unowned in the report.
- FR-3.4 The manager sees a list of pending follow-ups that are at least 2 working days late in Dhaka time (Friday and Saturday not counted). A follow-up due Thursday 17 December is listed from Monday 21 December (Q6). Everyone with CRM access has a list of the follow-ups due today or earlier: a salesperson their own, the manager and the owner all.
- FR-3.5 Only an active salesperson can own an enquiry; a salesperson on approved leave today cannot receive one; a school enquiry moves only to a salesperson trained for school accounts (Q9).
- FR-3.6 The manager or owner can change the owner of an open or waiting enquiry by hand, subject to FR-3.5; changing the owner of a won or lost enquiry is refused. Every change is kept in the owner history (Q15). The pending follow-up goes to the new owner with the same due date, and the new owner gets a notice. The cap does not stop a change by hand.
- FR-3.7 The manager is the one exception to FR-3.5: the manager holds enquiries that arrive because everyone eligible is at the cap (FR-9.4), school enquiries included, and passes them on by hand.

### FR-4 Monthly report [4]
- FR-4.1 For a Dhaka calendar month the report shows, per salesperson and as a team total: enquiries won in the month (count and value), lost in the month (count, with reasons), and open at month end, or now for the current month (Q7). A won or lost enquiry counts for the person who owned it when it closed. The manager has a row when holding enquiries, and enquiries without an owner show in an "Unowned" row, so the team total always adds up. A salesperson who has left has a row only in months with numbers. A future month is refused.
- FR-4.2 The manager and the owner see every row; a salesperson sees only their own.
- FR-4.3 The report has a print view that shows Bangla text correctly.

### FR-5 Employees and sign-in [5]
- FR-5.1 An employee has a name (English or Bangla), a department, a role (owner, manager, salesperson, staff), a login email, a yearly leave balance and, for salespeople, a "trained for school accounts" flag.
- FR-5.2 The owner adds, edits and deactivates employees; a deactivated employee cannot sign in and never receives enquiries (Q22). A salesperson who still owns open enquiries cannot be deactivated or given another role until those are moved by hand. Deactivating someone removes their shifts from today on and cancels their pending leave.
- FR-5.3 Everyone signs in with email and password; passwords are stored hashed (Q27).

### FR-6 Leave [6]
- FR-6.1 An employee, except the owner, requests leave with a start date, an end date and a reason. Days are counted in working days only (Q17).
- FR-6.2 A request is refused if its days exceed the balance of the leave's own year minus approved and pending days, if it crosses a calendar year, if it overlaps the person's own pending or approved leave, or if it starts in the past.
- FR-6.3 The manager approves or refuses requests of salespeople and staff; the owner approves or refuses anyone's, the manager's included; nobody approves their own (Q18, widened by D-21). A new request is announced to the manager, and the manager's own request to the owner. A request whose last day has passed can no longer be approved. Approval checks the balance again, minus approved days only.
- FR-6.4 The requester, or anyone who may approve the request, can cancel a pending request, or an approved one up to and including its last day. Days not taken return to the balance: when approved leave is cancelled part way, the working days before today count as taken and the rest return. A request that was never approved uses no days. Removed shifts do not come back. The other side gets a notice: the requester when someone else cancels; when the requester cancels, the person who approved the leave or, while it was pending, the person the request was announced to.
- FR-6.5 Only approved leave counts. Pending, refused or cancelled leave never makes a person absent.
- FR-6.6 The requester can print a leave approval letter that shows Bangla text correctly (Q23).
- FR-6.7 Approving leave removes the person's roster entries on the leave days in the same transaction, and the manager is shown the removed shifts so that they can be filled.

### FR-7 Attendance [7]
- FR-7.1 An employee checks in and checks out once per Dhaka day (Q19).
- FR-7.2 A second check-in, a check-out without a check-in, and a check-in on a day of approved leave are refused. A check-in on a Friday or Saturday, or without a shift, is accepted, because the book fair also runs on those days.
- FR-7.3 "Checked in now" means a check-in today with no check-out. A day left without a check-out is shown to the manager as a missing check-out.

### FR-8 Weekly roster [8]
- FR-8.1 A roster entry has a person, a date, a start and end time in 30-minute steps (Dhaka time) and a place: shop or book fair stall (Q20).
- FR-8.2 The manager and the owner create and remove entries; everyone sees their own roster; the manager sees the whole week.
- FR-8.3 An entry is refused if it overlaps another entry of the same person or falls on a day of their approved leave, if the person is not an active employee, or if its date is before today.
- FR-8.4 The weekly view runs Sunday to Saturday from the Sunday given; weekend days can be rostered for the book fair.

### FR-9 Reassignment when leave is approved [9]
- FR-9.1 When a salesperson's leave is approved, all their open enquiries move at that moment, in the same transaction as the approval (Q11).
- FR-9.2 Each enquiry goes to an eligible colleague: an active salesperson other than the person on leave, checked in now, not on approved leave today, below the open orders cap, and trained for school accounts if the customer is a school (Q12).
- FR-9.3 Enquiries are moved one at a time, oldest follow-up first; the colleague with the fewest open enquiries wins, recounted after each move; a tie goes to the earliest check-in today.
- FR-9.4 If eligible colleagues exist but all are at the cap, the enquiry goes to the manager. If the manager is on approved leave today, it waits as in FR-11.
- FR-9.5 The colleague gets an in-app notice and a new pending follow-up due the next working day after the move; the previous pending follow-up is closed as moved (Q13).

### FR-10 Book fair stall enquiries [10]
- FR-10.1 An enquiry entered with source "book fair stall" goes to a salesperson rostered at the stall at that moment (Dhaka time), checked in, below the cap, and trained if the customer is a school; if several fit, the one with the fewest open enquiries (Q16).
- FR-10.2 If nobody fits, it waits without an owner as in FR-11, and the owner gets an in-app notice.
- FR-10.3 Its first follow-up is due the next working day.

### FR-11 Waiting orders [11]
- FR-11.1 If nobody eligible is checked in, the enquiries wait without an owner, are listed for the owner and the manager as unowned, and the owner gets an in-app notice (Q14).
- FR-11.2 At each check-in, the waiting enquiries the person checking in is eligible for move to them, oldest first, up to the cap, each with a notice and a next-working-day follow-up, in the check-in transaction. Any left keep waiting.
- FR-11.3 Leave is often approved days before it starts, and the salesperson may take new enquiries in between. At each check-in by anyone, open enquiries whose owner is on approved leave today first become waiting (the owner is told as in FR-11.1), and FR-11.2 then applies. So nobody who is away keeps an open enquiry after the first check-in of the day.

### FR-12 Cancelled leave and owner history [12]
- FR-12.1 If leave is cancelled after enquiries moved, they stay with the colleague.
- FR-12.2 Every owner change is kept with the old owner, new owner, reason (leave approved, owner on leave, cap reached, waiting, check-in, by hand, book fair), who did it and when; the enquiry page shows it.

### FR-13 Notices, lists and languages (common rules)
- FR-13.1 In-app notices: order moved to you, book fair enquiry for you, orders waiting without an owner, leave approved, refused or cancelled, new leave request to approve. A bell shows the unread count; a notice can be marked read (Q24).
- FR-13.2 Lists that can grow are paged (default 20, at most 100) and sortable or filterable as listed in Q25.
- FR-13.3 Names, notes, search and print views work in Bangla and English; the main screen labels can switch to Bangla (Q23).
- FR-13.4 Key changes (stage changes, owner changes, leave decisions, roster changes, overrides) are kept in a history with who and when.

## Non-functional requirements

- NFR-1 Every input is checked on the server. Errors answer 422 naming the bad fields, 401, 403, 404 or 409, with a stable error code and never a stack trace.
- NFR-2 Access: wrong role for an action answers 403; a record that is not the user's own or their team's answers 404; no sign-in answers 401. Every route is checked on the server.
- NFR-3 Times are stored in UTC and shown in Asia/Dhaka. Dates and deadlines are judged in Dhaka time. Working days skip Friday and Saturday.
- NFR-4 Money is stored as whole taka in integer columns and shown with the taka sign and Bangladeshi grouping (৳ 1,20,000).
- NFR-5 Reassignment on leave approval and on check-in runs in one database transaction with the event; any failure rolls all of it back.
- NFR-6 Logs never hold passwords, tokens or personal data.
- NFR-7 Text is stored as UTF-8 and searched case-insensitively in English and Bangla; print views embed a Bangla font.
- NFR-8 Screens are made for the job: real labels, one style, readable on a phone, usable with the keyboard, WCAG AA contrast.
- NFR-9 On a fresh clone with no `.env`, `make install` then `make test` runs every test with coverage (API at least 80%, web at least 65%); `docker compose up` starts the database, API and web with migrations and seed data.
- NFR-10 Linters report 0 errors and 0 warnings; function complexity is 15 or less; under 5% of the code is duplicated; no package has a known high or critical vulnerability.
- NFR-11 A CI pipeline runs the linters and tests on every push.

## Constraints

- Stack (Q26): TypeScript; NestJS 11 with Drizzle and PostgreSQL 17 in `api/`; React with Vite in `web/`; Playwright in `e2e/`. Node version pinned and tested on Node 20 and 22.
- Built with AWS AI-DLC and BMAD; documents in `aidlc-docs/` with Excel copies.
- Company time zone Asia/Dhaka (UTC+6); weekend Friday and Saturday.
- Roles from the brief: owner, manager, salesperson, staff.
- Team A: five members, one product; small typed commits under each member's own account; no AI co-author.

## Out of scope

From the brief: hiring, performance reviews, payroll, half-day leave, monthly hours reports, point of sale, stock, online shop and accounting. Also out of scope by decision: public holidays (only Friday and Saturday are non-working), several leave types, email or SMS notices, and moving data from the old notebooks.

## Open questions and answers

All 32 clarifying questions are answered in `requirement-verification-questions.md` (recommended options confirmed by the team lead on 22 December 2026). The decision the brief leaves to the team, the open orders cap, is 15 open enquiries per person (Q10); its reason is in the SRS.
