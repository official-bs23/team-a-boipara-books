# Epics

BMAD agent: PM

Seven epics follow the brief: customers and enquiries, follow-ups and the report (CRM); people, leave, attendance and roster (HR); the rules that join them; and the platform rules every project shares.

## Epic A: Customers and enquiries

- **Goal:** Every customer and enquiry is recorded once, with its type, stage, value and owner, so nothing lives in a notebook.
- **Brief requirements:** 1, 2
- **Requirement IDs:** FR-1, FR-2
- **Scope:** Customers, contacts, history and search; enquiries, stages and lost reasons; enquiry lists.
- **Unit:** crm
- **Stories:** A1 Record a customer, A2 Find a customer and see their history, A3 Record an enquiry with its first follow-up, A4 Move an enquiry through its stages, A5 List enquiries with filters

## Epic B: Follow-ups and the monthly report

- **Goal:** No customer waits for a call back, and the owner sees each salesperson's month.
- **Brief requirements:** 3, 4
- **Requirement IDs:** FR-3, FR-4
- **Scope:** Pending follow-ups, completing them, the late list, the monthly report and its print view.
- **Unit:** crm
- **Stories:** B1 Complete a follow-up and set the next one, B2 See follow-ups two working days late, B3 Read the monthly report

## Epic C: People and sign-in

- **Goal:** Each person signs in with their own role, and the owner keeps the team and its settings current.
- **Brief requirements:** 5
- **Requirement IDs:** FR-5, SRS-F28
- **Scope:** Sign-in, tokens, employees with department, role and the trained-for-schools flag, the open orders cap.
- **Unit:** core
- **Stories:** C1 Sign in, C2 Manage employees, C3 Set the open orders cap

## Epic D: Leave

- **Goal:** Leave is fair, counted in working days against a yearly balance, and only approved leave counts.
- **Brief requirements:** 6
- **Requirement IDs:** FR-6
- **Scope:** Requests, approval, refusal, cancel, balances, the leave letter.
- **Unit:** hr
- **Stories:** D1 Request leave, D2 Approve or refuse leave, D3 Cancel leave, D4 Only approved leave counts, D5 Print a leave letter

## Epic E: Attendance and the weekly roster

- **Goal:** The shop knows who is at work now and who works which shift, including the book fair stall.
- **Brief requirements:** 7, 8
- **Requirement IDs:** FR-7, FR-8
- **Scope:** Check-in, check-out, missing check-outs, roster entries and the weekly view.
- **Unit:** hr
- **Stories:** E1 Check in and check out, E2 Spot a forgotten check-out, E3 Build the weekly roster

## Epic F: Orders never left behind

- **Goal:** An open order always has someone at work responsible for it: the January story never happens again.
- **Brief requirements:** 9, 10, 11, 12
- **Requirement IDs:** FR-9 to FR-12
- **Scope:** Moving open orders on leave approval, choosing the colleague, waiting orders, moving at check-in, book fair routing, owner history.
- **Unit:** core
- **Stories:** F1 Move open orders when leave is approved, F2 Choose the colleague fairly, F3 Keep orders waiting when nobody is eligible, F4 Move waiting orders at the next check-in, F5 Route a book fair enquiry to the person at the stall, F6 Keep the owner history after a cancel, F7 Change an owner by hand

## Epic G: Platform: access, errors, time, money, language, notices

- **Goal:** The common rules hold on every screen and endpoint.
- **Brief requirements:** Common rules
- **Requirement IDs:** FR-13, NFR-1 to NFR-8
- **Scope:** Error bodies, 401/403/404, Dhaka time, taka, Bangla, notices, change history, phone and keyboard use.
- **Unit:** core, web
- **Stories:** G1 Get clear errors, G2 See Dhaka time and taka everywhere, G3 Read my notices, G4 Use the screens in Bangla, on a phone and with the keyboard, G5 Keep a history of key changes

## Build order

The letters follow the brief, not the order of work. Each step uses only what the steps before it finished.

1. **C, G1, G2 and G5** (core): sign-in, employees, settings, errors, dates, money and the change history. Every other story needs a signed-in user.
2. **A, B, G3** (crm) and **D, E** (hr) side by side. They touch different modules. B3 needs A4.
3. **F** (core, with F5 in hr and F7 in crm): needs open enquiries from A, approved leave from D, and check-ins and shifts from E. Until F1 and F4 are ready, leave approval and check-in call the two reassignment functions agreed in the design.
4. **D5 and G4** (web), and the browser checks of every story.
