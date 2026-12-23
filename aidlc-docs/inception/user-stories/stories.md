# User stories

BMAD agent: PM

31 stories in 7 epics with 165 acceptance criteria, each written as Given / When / Then. Every criterion has an ID, the exact name its test will carry, and a QA checkpoint in `qa-checkpoints.md`. Criteria marked (browser) are also checked by Playwright in `e2e/`. Dates in the examples are in Dhaka time; 17 December 2026 is a Thursday.

Priorities (MoSCoW): Must serves a brief requirement or a common rule; Should is a helper. If time runs short, cut Should stories in this order: C3, E2, D5, G4 (Bangla labels only), never below the common rules. The unit shows who builds it: core (Sazzad), crm (Sefat), hr (Mostafiz), web (Sharif).

## Epic A: Customers and enquiries

### Story A1: Record a customer

As a salesperson, I want to add a school, shop or person as a customer with an English or Bangla name, so that every enquiry starts from a real customer record.

- **Priority:** Must
- **Personas:** Salesperson
- **Unit:** crm
- **Traceability:** Brief 1; FR-1.1, FR-1.4; SRS-F01, SRS-N08

Acceptance criteria:

- **AC-A1.1** Given I am signed in as a salesperson, when I add the school "Udayan School" of type school with phone 01711000001, then the customer is saved and returned with 201. Test: `creates a customer with a name, type and phone`
- **AC-A1.2** Given a customer form without a name, when I save it, then it is refused with 422 naming name. Test: `rejects a customer without a name with 422 naming name`
- **AC-A1.3** Given a customer named "উদয়ন বিদ্যালয়", when I save it and read it back, then the Bangla name is returned exactly as sent. Test: `saves a Bangla customer name unchanged`
- **AC-A1.4** Given I am signed in as staff, when I try to add a customer, then it is refused with 403. Test: `refuses customer changes to staff with 403`
- **AC-A1.5** Given an address of 301 characters, when I save the customer, then it is refused with 422 naming address. Test: `refuses customer details that are too long`
- **AC-A1.6** Given Tanvir (not trained) owns an open enquiry of a customer of type person, when the customer is changed to type school, then Tanvir still owns the enquiry. Test: `keeps the owner when a customer becomes a school`

### Story A2: Find a customer and see their history

As a salesperson, I want to search customers in English or Bangla and open a customer's history, so that I know every past order and contact before I call.

- **Priority:** Must
- **Personas:** Salesperson, Manager
- **Unit:** crm
- **Traceability:** Brief 1; FR-1.2, FR-1.3, FR-13.2; SRS-F02, SRS-F03, SRS-N03

Acceptance criteria:

- **AC-A2.1** Given a customer named "রহমান স্টোর", when I search for "রহমান", then the customer is in the results. Test: `finds a customer by a Bangla name`
- **AC-A2.2** Given a customer with 2 enquiries and 3 contacts, when I open the customer, then I see both enquiries with stage, value and owner and the 3 contacts, newest first. Test: `shows a customer's enquiries and contacts newest first`
- **AC-A2.3** Given a customer, when I log a call with the note "Asked for class six list", then the contact is saved with me and the time, and appears in the history. Test: `logs a contact on the customer history`
- **AC-A2.4** Given 200 customers, when I list customers with page 2 and page_size 50, then I get customers 51 to 100 and total_pages 4. Test: `pages the customer list`

### Story A3: Record an enquiry with its first follow-up

As a salesperson, I want to record an enquiry with an estimated value and a first follow-up date, so that it is owned and has a next step from the first minute.

- **Priority:** Must
- **Personas:** Salesperson
- **Unit:** crm
- **Traceability:** Brief 2, 3; FR-2.1, FR-3.1; SRS-F04, SRS-F08

Acceptance criteria:

- **AC-A3.1** (browser) Given I am signed in as a salesperson and the customer Udayan School exists, when I record "300 class-six textbooks" worth ৳ 1,20,000 with a first follow-up on Sunday 27 December, then it is saved with me as owner, stage new, and one pending follow-up on 27 December. Test: `creates an enquiry owned by me with one pending follow-up`
- **AC-A3.2** Given a first follow-up date on Friday 25 December, when I record the enquiry, then it is refused with 422 NOT_A_WORKING_DAY naming first_follow_up_on. Test: `refuses a first follow-up on a Friday or Saturday`
- **AC-A3.3** Given no customer_id, when I record an enquiry, then it is refused with 422 naming customer_id. Test: `rejects an enquiry without a customer with 422 naming customer_id`
- **AC-A3.4** Given an enquiry owned by another salesperson, when I open it by its id, then the answer is 404. Test: `answers 404 for another salesperson's enquiry`
- **AC-A3.5** Given I am signed in as the manager, when I record a non-book-fair enquiry with owner_id set to Rahim (an eligible salesperson), then Rahim owns it, gets an order_moved notice, and the owner history records reason created. Test: `lets the manager create an enquiry for a chosen salesperson`
- **AC-A3.6** Given I am signed in as the manager or owner, when I record a non-book-fair enquiry without owner_id, then it is refused with 422 naming owner_id. Test: `requires owner_id when a manager or owner creates an enquiry`
- **AC-A3.7** Given I am signed in as the manager, when I record a school enquiry with owner_id set to an untrained, inactive or on-leave salesperson, then it is refused with 409 OWNER_NOT_ELIGIBLE. Test: `refuses creating an enquiry for an ineligible salesperson`
- **AC-A3.8** Given I am signed in as a salesperson, when I record an enquiry with owner_id, then it is refused with 403. Test: `refuses owner_id from a salesperson creating an enquiry`
- **AC-A3.9** Given a customer_id that does not exist, or a value of ৳ 1,00,00,00,000, when I record the enquiry, then it is refused with 422 naming the field. Test: `refuses an unknown customer or a value that is too large`
- **AC-A3.10** Given I am a salesperson with 15 open enquiries and the cap is 15, when I record another, then it is saved with me as owner. Test: `lets a salesperson at the cap record a new enquiry`
- **AC-A3.11** Given I record an enquiry as a salesperson, when I open its history, then the first row shows me as owner with reason created. Test: `starts the owner history of a new enquiry`

### Story A4: Move an enquiry through its stages

As a salesperson, I want to move an enquiry from new to quotation, then to won or lost with a reason, so that the shop sees true results and why orders are lost.

- **Priority:** Must
- **Personas:** Salesperson, Owner
- **Unit:** crm
- **Traceability:** Brief 2; FR-2.2 to FR-2.4, FR-3.3; SRS-F05, SRS-F06

Acceptance criteria:

- **AC-A4.1** Given a new enquiry worth ৳ 1,20,000, when I move it to quotation, then its stage is quotation. Test: `moves a new enquiry to quotation`
- **AC-A4.2** Given an enquiry in quotation with a pending follow-up, when I move it to won, then its stage is won, closed_at is set and the follow-up is closed. Test: `closes the pending follow-up when an enquiry is won`
- **AC-A4.3** Given an open enquiry, when I move it to lost without a reason, then it is refused with 422 naming lost_reason. Test: `refuses a lost enquiry without a reason`
- **AC-A4.4** Given an open enquiry, when I move it to lost with reason other and no note, then it is refused with 422 naming lost_note. Test: `requires a note when the lost reason is other`
- **AC-A4.5** Given a new enquiry, when I move it straight to won, then it is refused with 409 INVALID_STAGE_CHANGE. Test: `refuses won straight from new`
- **AC-A4.6** Given a won enquiry, when I move it to lost, then it is refused with 409 INVALID_STAGE_CHANGE. Test: `keeps won and lost final`
- **AC-A4.7** Given a waiting enquiry without an owner, when the manager moves it to lost with a reason, then it is closed, no longer waits, and counts in the Unowned row of the report. Test: `lets the manager close a waiting enquiry`

### Story A5: List enquiries with filters

As a manager, I want to list enquiries by stage, owner, customer and source, sorted by next follow-up, so that I can see the pipeline and who holds what.

- **Priority:** Must
- **Personas:** Manager, Salesperson
- **Unit:** crm
- **Traceability:** Brief 2; FR-2.5; SRS-F07

Acceptance criteria:

- **AC-A5.1** Given enquiries in every stage, when I list stage quotation, sorted by next follow-up, then only quotation enquiries come back, earliest follow-up first. Test: `filters enquiries by stage and sorts by next follow-up`
- **AC-A5.2** Given I am a salesperson and colleagues own other enquiries, when I list enquiries, then only my own enquiries come back. Test: `lists only a salesperson's own enquiries`
- **AC-A5.3** Given I am a salesperson, when I list enquiries with owner_id of a colleague, then it is refused with 403. Test: `refuses the owner filter to a salesperson`

## Epic B: Follow-ups and the monthly report

### Story B1: Complete a follow-up and set the next one

As a salesperson, I want to record what happened on a follow-up and set the next date in one step, so that an open enquiry always has a next step.

- **Priority:** Must
- **Personas:** Salesperson
- **Unit:** crm
- **Traceability:** Brief 3; FR-3.1, FR-3.2; SRS-F09

Acceptance criteria:

- **AC-B1.1** (browser) Given a pending follow-up on an open enquiry, when I complete it with outcome "Sent price list" and next follow-up Monday 28 December, then it is done and a new pending follow-up on 28 December exists. Test: `completes a follow-up and creates the next one`
- **AC-B1.2** Given a pending follow-up on an open enquiry, when I complete it without a next follow-up date, then it is refused with 422 naming next_follow_up_on. Test: `requires the next follow-up date on an open enquiry`
- **AC-B1.3** Given a pending follow-up, when I set the next follow-up on Saturday 26 December, then it is refused with 422 NOT_A_WORKING_DAY. Test: `refuses a next follow-up on a weekend day`
- **AC-B1.4** Given a follow-up that is already done, moved or closed, when I try to complete it again, then it is refused with 409 FOLLOW_UP_CLOSED (and another salesperson's follow-up answers 404 first). Test: `refuses completing a follow-up that is already closed`
- **AC-B1.5** Given my follow-ups due yesterday, today and tomorrow and a colleague's due today, when I list follow-ups with due=today, then I get yesterday's and today's, oldest first. Test: `lists my follow-ups due today or earlier`

### Story B2: See follow-ups two working days late

As a manager, I want to see every follow-up that is two or more working days late, so that no school waits for a call back.

- **Priority:** Must
- **Personas:** Manager
- **Unit:** crm
- **Traceability:** Brief 3; FR-3.4; SRS-F10

Acceptance criteria:

- **AC-B2.1** Given a pending follow-up due Thursday 17 December, when I open the late list on Monday 21 December, then it is listed as 2 working days late. Test: `lists a follow-up due Thursday as late on Monday`
- **AC-B2.2** Given a pending follow-up due Thursday 17 December, when I open the late list on Sunday 20 December, then it is not listed, because Friday and Saturday do not count. Test: `does not count Friday and Saturday as late days`
- **AC-B2.3** Given I am a salesperson, when I open the late list, then it is refused with 403. Test: `refuses the late list to a salesperson`
- **AC-B2.4** Given a waiting order with no owner whose follow-up was due Thursday 17 December, when I open the late list on Monday 21 December, then it is listed with no owner. Test: `lists a waiting order on the late list`

### Story B3: Read the monthly report

As an owner, I want to see won, open and lost enquiries per salesperson for a month, so that I know how each salesperson is doing.

- **Priority:** Must
- **Personas:** Owner, Manager, Salesperson
- **Unit:** crm
- **Traceability:** Brief 4; FR-4.1 to FR-4.3; SRS-F12

Acceptance criteria:

- **AC-B3.1** Given in December Rahim won 2 enquiries worth ৳ 1,50,000, lost 1 for price and holds 3 open, when I open the report for 2026-12, then Rahim's row shows won 2, ৳ 1,50,000, lost 1 (price 1) and open 3, and the team row adds every salesperson. Test: `reports won, lost and open enquiries per salesperson`
- **AC-B3.2** Given an enquiry won at 00:30 on 1 December Dhaka time (18:30 UTC on 30 November), when I open the reports for November and December, then it counts in December, not November. Test: `counts a win by its Dhaka month`
- **AC-B3.3** Given I am the salesperson Tanvir, when I open the report, then I see only my own row. Test: `shows a salesperson only their own report row`
- **AC-B3.4** Given a month written as 2026-13, when I open the report, then it is refused with 422 naming month. Test: `rejects an invalid report month`
- **AC-B3.5** Given a waiting enquiry with no owner and one held by the manager, when I open the report, then they show in an Unowned row and the manager's row, and all rows add up to the team row. Test: `adds unowned and manager enquiries to the team total`
- **AC-B3.6** Given a salesperson named "নুসরাত জাহান" with results in December, when I open the print view of the report, then it shows the month, her Bangla name and the amounts with ৳ in a Bangla font. Test: `prints the monthly report with Bangla names`
- **AC-B3.7** Given today is in December 2026, when I open the report for 2027-01, then it is refused with 422 naming month. Test: `refuses a report for a future month`
- **AC-B3.8** Given a salesperson who won an enquiry in November and has since been deactivated, when I open the reports for November and December, then they have a row in November only. Test: `reports someone who has left only in months with numbers`

## Epic C: People and sign-in

### Story C1: Sign in

As an employee, I want to sign in with my email and password, so that I see only what my role allows.

- **Priority:** Must
- **Personas:** All
- **Unit:** core
- **Traceability:** Brief 5; FR-5.3; SRS security

Acceptance criteria:

- **AC-C1.1** (browser) Given an active employee, when I sign in with the right email and password, then I get an access token and a refresh token. Test: `signs in with email and password`
- **AC-C1.2** Given a wrong password or an unknown email, when I sign in, then both answer 401 with the same message. Test: `answers 401 with one message for any failed sign-in`
- **AC-C1.3** Given a deactivated employee, when they sign in, then the answer is 401. Test: `refuses sign-in to a deactivated employee`
- **AC-C1.4** Given no token or an expired token, when I call any protected endpoint, then the answer is 401. Test: `answers 401 without a valid token`
- **AC-C1.5** Given 5 failed sign-ins for one email in 15 minutes, when I try a sixth time, then the answer is 429. Test: `limits repeated failed sign-ins`

### Story C2: Manage employees

As an owner, I want to add and edit employees with their department, role, login and school training, so that the right people get the right work.

- **Priority:** Must
- **Personas:** Owner
- **Unit:** core
- **Traceability:** Brief 5; FR-5.1, FR-5.2; SRS-F13

Acceptance criteria:

- **AC-C2.1** Given I am the owner, when I add Rahim as a salesperson in Sales, trained for school accounts, then he is saved with 201 and his password is stored only as a hash. Test: `creates an employee and stores only a password hash`
- **AC-C2.2** Given I am the manager, when I try to add an employee, then it is refused with 403. Test: `refuses employee changes to the manager`
- **AC-C2.3** Given an employee with the email rahim@boipara.test, when I add another with RAHIM@boipara.test, then it is refused with 409 EMAIL_TAKEN. Test: `refuses a duplicate login email`
- **AC-C2.4** Given a staff member, when I mark them trained for school accounts, then it is refused with 422 naming trained_for_schools. Test: `allows the school training flag only for salespeople`
- **AC-C2.5** Given Nusrat still owns an open enquiry, when I deactivate her or change her role, then it is refused with 409 HAS_OPEN_ENQUIRIES. Test: `refuses to deactivate a salesperson with open enquiries`
- **AC-C2.6** Given a cashier with a shift tomorrow, a shift last week and pending leave, when I deactivate them, then tomorrow's shift is removed, the pending leave is cancelled and last week's shift stays. Test: `removes coming shifts and pending leave when an employee is deactivated`

### Story C3: Set the open orders cap

As an owner, I want to change how many open orders one person may hold, so that the rule fits term time and the book fair.

- **Priority:** Should
- **Personas:** Owner
- **Unit:** core
- **Traceability:** Brief You decide; SRS-F28; D-1

Acceptance criteria:

- **AC-C3.1** Given the cap is 15, when I set it to 10, then the next reassignment uses 10. Test: `uses the open orders cap set by the owner`
- **AC-C3.2** Given I am the owner, when I set the cap to 0, then it is refused with 422 naming open_orders_cap. Test: `rejects a cap below 1`

## Epic D: Leave

### Story D1: Request leave

As an employee, I want to request leave and see how many working days it uses, so that I know my balance before I ask.

- **Priority:** Must
- **Personas:** Salesperson, Staff, Manager
- **Unit:** hr
- **Traceability:** Brief 6; FR-6.1, FR-6.2; SRS-F14, SRS-F15

Acceptance criteria:

- **AC-D1.1** Given a balance of 20 days, when I request Sunday 27 to Thursday 31 December, then it is saved as pending for 5 working days. Test: `counts a Sunday to Thursday request as 5 working days`
- **AC-D1.2** Given a balance of 20 days, when I request Thursday 24 to Sunday 27 December, then it counts 2 working days, because Friday and Saturday are skipped. Test: `skips Friday and Saturday when counting leave`
- **AC-D1.3** Given 3 days left after approved and pending leave, when I request 4 working days, then it is refused with 422 LEAVE_EXCEEDS_BALANCE. Test: `refuses leave longer than the balance`
- **AC-D1.4** Given a request from 30 December 2026 to 3 January 2027, when I send it, then it is refused with 422 naming end_on. Test: `refuses leave that crosses a calendar year`
- **AC-D1.5** Given my own pending leave on 28 to 29 December, when I request 29 to 30 December, then it is refused with 409 LEAVE_OVERLAP. Test: `refuses leave that overlaps my own leave`
- **AC-D1.6** Given today is 22 December, when I request leave starting 21 December, then it is refused with 422 naming start_on. Test: `refuses leave that starts in the past`
- **AC-D1.7** Given I am a salesperson, when I send a leave request, then the manager gets a notice of a new request to approve, and the owner does not. Test: `notifies the approver of a new leave request`
- **AC-D1.8** Given a colleague's leave request, when I open it by its id, then the answer is 404. Test: `answers 404 for a colleague's leave request`
- **AC-D1.9** Given no days left in 2026, when I request Sunday 3 to Monday 4 January 2027, then it is saved as pending, because it uses the balance of 2027. Test: `counts leave against the balance of its own year`
- **AC-D1.10** Given a request from Friday 25 to Saturday 26 December, when I send it, then it is refused with 422 naming end_on. Test: `refuses leave without a working day`
- **AC-D1.11** Given a reason of 501 characters, when I request leave, then it is refused with 422 naming reason. Test: `refuses a leave reason longer than 500 characters`
- **AC-D1.12** Given I am the owner, when I request leave, then it is refused with 403, because nobody could approve it. Test: `refuses a leave request from the owner`

### Story D2: Approve or refuse leave

As a manager, I want to approve or refuse my team's leave requests, so that the roster and the orders can plan around it.

- **Priority:** Must
- **Personas:** Manager, Owner
- **Unit:** hr
- **Traceability:** Brief 6; FR-6.3, FR-6.7; SRS-F16, D-16

Acceptance criteria:

- **AC-D2.1** Given a pending request from a cashier, when I approve it, then it is approved, the cashier gets a notice and the balance drops by its days. Test: `approves a leave request and notifies the requester`
- **AC-D2.2** Given a pending request, when a staff member tries to approve it, then it is refused with 403. Test: `refuses leave approval to staff`
- **AC-D2.3** Given my own pending request as the manager, when I approve it, then it is refused with 403 SELF_APPROVAL, and only the owner can approve it. Test: `refuses approving your own leave`
- **AC-D2.4** Given a pending request, when I refuse it with the note "Book fair week", then it is refused, the balance is unchanged and the requester gets a notice. Test: `refuses a leave request without using the balance`
- **AC-D2.5** Given Rahim is rostered on 28 December and has pending leave that day, when I approve the leave, then the shift is removed and shown to me as removed. Test: `removes shifts on the days of approved leave`
- **AC-D2.6** Given a pending request that ended yesterday, when I approve it, then it is refused with 409 LEAVE_ENDED. Test: `refuses approving leave after its last day`
- **AC-D2.7** Given a request that was already refused, when I approve it, then it is refused with 409 LEAVE_DECIDED and stays refused. Test: `refuses deciding a leave request twice`
- **AC-D2.8** Given a cashier has 5 days left and a pending request for those 5 days, when I approve it, then it is approved, because the request does not count against itself. Test: `approves leave that uses the whole balance`
- **AC-D2.9** Given a pending request for 5 days and a yearly balance that the owner has since lowered to 3 days, when I approve it, then it is refused with 422 LEAVE_EXCEEDS_BALANCE and stays pending. Test: `checks the balance again when leave is approved`
- **AC-D2.10** Given a pending request from a cashier while the manager is away, when I approve it as the owner, then it is approved and the cashier gets a notice. Test: `lets the owner approve leave of salespeople and staff`

### Story D3: Cancel leave

As an employee, I want to cancel a pending or approved leave before it ends, so that my plans can change and my balance comes back.

- **Priority:** Must
- **Personas:** Salesperson, Staff, Manager, Owner
- **Unit:** hr
- **Traceability:** Brief 6, 12; FR-6.4, FR-12.1; SRS-F17

Acceptance criteria:

- **AC-D3.1** Given my approved leave of 5 days that has not started, when I cancel it, then it is cancelled and the 5 days return to my balance. Test: `returns the days of cancelled leave to the balance`
- **AC-D3.2** Given my approved leave that ended yesterday, when I cancel it, then it is refused with 409 LEAVE_ENDED. Test: `refuses cancelling leave after its last day`
- **AC-D3.3** Given my approved leave from Sunday 20 to Thursday 24 December, when I cancel it on Tuesday 22 December, then 2 days count as taken and 3 days return to my balance. Test: `returns only the days not taken when leave is cancelled part way`
- **AC-D3.4** Given Nusrat's approved leave, which I approved as the manager, when I cancel it, then it is cancelled and her days return. Test: `lets the approver cancel leave`
- **AC-D3.5** Given my request for Sunday 20 to Thursday 24 December was never approved, when I cancel it on Tuesday 22 December, then no day counts as taken. Test: `uses no days when pending leave is cancelled`
- **AC-D3.6** Given my approved leave from Sunday 20 to Thursday 24 December, when I cancel it on Thursday 24 December, then it is cancelled, 4 days count as taken and 1 day returns. Test: `lets leave be cancelled on its last day`
- **AC-D3.7** Given Rahim's shift on 28 December was removed when his leave was approved, when the leave is cancelled, then the shift stays removed and the manager can add it again. Test: `does not bring back removed shifts when leave is cancelled`
- **AC-D3.8** Given Nusrat's approved leave that has not started, when I cancel it as the owner, then it is cancelled and her days return. Test: `lets the owner cancel anyone's leave`
- **AC-D3.9** Given my leave that the owner approved, when I cancel it, then the owner gets a notice that it was cancelled; had it still been pending, the manager would get the notice. Test: `notifies the approver when the requester cancels leave`
- **AC-D3.10** Given Nusrat's approved leave, when I cancel it as the manager, then Nusrat gets a notice that it was cancelled. Test: `notifies the requester when the approver cancels leave`

### Story D4: Only approved leave counts

As a manager, I want to trust that pending, refused or cancelled leave never makes anyone absent, so that nobody is skipped by mistake.

- **Priority:** Must
- **Personas:** Manager, Salesperson
- **Unit:** hr
- **Traceability:** Brief 6, common rules; FR-6.5; BR-5

Acceptance criteria:

- **AC-D4.1** Given Tanvir has pending leave for today, when he checks in and the manager rosters him today, then both succeed. Test: `lets a person with pending leave check in and be rostered`
- **AC-D4.2** Given Tanvir has refused leave for today and is checked in, when Nusrat's leave is approved, then Tanvir can still receive her orders. Test: `keeps a person with refused leave eligible for orders`
- **AC-D4.3** Given Nusrat requests leave, when the request is only pending, then her open orders stay with her. Test: `does not move orders for pending leave`

### Story D5: Print a leave letter

As an employee, I want to print my leave approval letter with my Bangla name, so that I have a proper letter for my records.

- **Priority:** Should
- **Personas:** Staff, Salesperson
- **Unit:** web
- **Traceability:** Brief 6, common rules; FR-6.6; SRS-F29

Acceptance criteria:

- **AC-D5.1** Given an approved leave for "নুসরাত জাহান", when I open the print view, then the letter shows the name, dates and days in a Bangla font. Test: `prints a leave letter with a Bangla name`
- **AC-D5.2** Given a pending leave, when I open the print view, then there is no letter, only a message that it is not approved yet. Test: `prints a letter only for approved leave`

## Epic E: Attendance and the weekly roster

### Story E1: Check in and check out

As an employee, I want to check in when I arrive and check out when I leave, so that the shop knows who is at work now.

- **Priority:** Must
- **Personas:** All
- **Unit:** hr
- **Traceability:** Brief 7; FR-7.1, FR-7.2; SRS-F18

Acceptance criteria:

- **AC-E1.1** (browser) Given I have not checked in today, when I check in, then it is saved with the time. Test: `checks in once a day`
- **AC-E1.2** Given I checked in today, when I check in again, then it is refused with 409 ALREADY_CHECKED_IN. Test: `refuses a second check-in on the same day`
- **AC-E1.3** Given I have not checked in today, when I check out, then it is refused with 409 NOT_CHECKED_IN. Test: `refuses a check-out without a check-in`
- **AC-E1.4** Given I am on approved leave today, when I check in, then it is refused with 409 ON_LEAVE. Test: `refuses a check-in on a day of approved leave`
- **AC-E1.5** Given I checked in today, when I check out, then the time is saved and I no longer count as checked in now. Test: `checks out once a day`
- **AC-E1.6** Given I checked out today, when I check out again, then it is refused with 409 ALREADY_CHECKED_OUT. Test: `refuses a second check-out on the same day`
- **AC-E1.7** Given colleagues have leave requests and attendance too, when I open the leave list or the attendance list as staff or a salesperson, then I see only my own. Test: `lists only their own leave and attendance for staff and salespeople`
- **AC-E1.8** Given it is Friday 25 December and I have no shift, when I check in for the book fair, then it is saved and I count as checked in now. Test: `allows a check-in on a weekend day without a shift`

### Story E2: Spot a forgotten check-out

As a manager, I want to see who forgot to check out, so that attendance stays true and nobody counts as at work by mistake.

- **Priority:** Should
- **Personas:** Manager
- **Unit:** hr
- **Traceability:** Brief 7; FR-7.3; SRS-F18, D-6

Acceptance criteria:

- **AC-E2.1** Given Rahim checked in yesterday and never checked out, when I open missing check-outs, then his day is listed. Test: `lists a day without a check-out`
- **AC-E2.2** Given Rahim checked in yesterday and never checked out, and has not checked in today, when Nusrat's leave is approved, then Rahim is not treated as checked in now. Test: `does not count yesterday's open check-in as checked in now`

### Story E3: Build the weekly roster

As a manager, I want to plan who works which day and shift, including the book fair stall, so that the shop and the stall are always covered.

- **Priority:** Must
- **Personas:** Manager, Staff
- **Unit:** hr
- **Traceability:** Brief 8; FR-8.1 to FR-8.4; SRS-F19

Acceptance criteria:

- **AC-E3.1** Given the week starting Sunday 27 December, when I roster Rahim at the book fair stall on 27 December from 10:00 to 14:00, then the entry is saved and shows in GET /roster?week=2026-12-27. Test: `creates a roster entry at the book fair stall`
- **AC-E3.2** Given Rahim works 10:00 to 14:00 on 27 December, when I add 13:00 to 17:00 for him on the same day, then it is refused with 409 ROSTER_OVERLAP. Test: `refuses a roster entry that overlaps another`
- **AC-E3.3** Given Rahim works 10:00 to 14:00 on 27 December, when I add 14:00 to 18:00, then it is saved, because a shift does not include its end time. Test: `allows back-to-back shifts`
- **AC-E3.4** Given Nusrat has approved leave on 28 December, when I roster her that day, then it is refused with 409 ON_LEAVE. Test: `refuses a roster entry on a day of approved leave`
- **AC-E3.5** Given a week given as Monday 28 December, when I open the roster, then it is refused with 422 naming week. Test: `requires the roster week to start on a Sunday`
- **AC-E3.6** Given I am staff, when I open the roster and try to add an entry, then I see only my own shifts, and adding is refused with 403. Test: `shows staff only their own shifts and refuses roster changes`
- **AC-E3.7** Given Rahim's shift on 27 December, when I remove it as the manager, then it is gone from the week and the removal is in the change history. Test: `removes a roster entry`
- **AC-E3.8** Given an employee_id that is unknown or belongs to a deactivated employee, when I add a shift, then it is refused with 422 naming employee_id. Test: `refuses a roster entry for an unknown or deactivated employee`
- **AC-E3.9** Given a shift from 14:00 to 10:00, or one that starts at 10:15, when I add it, then it is refused with 422 naming end_time or start_time. Test: `refuses a shift that ends before it starts or is not in 30-minute steps`
- **AC-E3.10** Given today is 22 December, when I add a shift on 21 December, then it is refused with 422 naming date; a shift today is saved. Test: `refuses a shift on a past date`

## Epic F: Orders never left behind

### Story F1: Move open orders when leave is approved

As a manager, I want to approve a salesperson's leave and see their open orders move to colleagues at work, so that no customer is left waiting, as the school was in January.

- **Priority:** Must
- **Personas:** Manager, Salesperson, Owner
- **Unit:** core
- **Traceability:** Brief 9; FR-9.1, FR-9.5; SRS-F16, SRS-F21, SRS-N06

Acceptance criteria:

- **AC-F1.1** (browser) Given Nusrat holds the open school order "300 class-six textbooks", Rahim (trained) and Tanvir (not trained) are checked in, and Tanvir has fewer open orders, when I approve Nusrat's leave, then the school order moves to Rahim, not Tanvir. Test: `moves a school order only to a colleague trained for school accounts`
- **AC-F1.2** Given Nusrat also holds an open order from a person, when I approve her leave, then it moves to Tanvir, who has the fewest open orders. Test: `moves open orders to the checked-in colleague with the fewest open orders`
- **AC-F1.3** (browser) Given the leave is approved on Thursday 24 December, when the orders move, then each new owner has a pending follow-up due Sunday 27 December and an in-app notice. Test: `gives the colleague a notice and a follow-up due the next working day`
- **AC-F1.4** Given the move fails half way, when the approval is saved, then nothing is saved: the leave is still pending and no order moved. Test: `rolls back the approval when moving the orders fails`
- **AC-F1.5** Given Nusrat's won and lost enquiries, when her leave is approved, then they keep Nusrat as owner. Test: `moves only open orders`

### Story F2: Choose the colleague fairly

As an owner, I want to trust the system to share the moved orders fairly and within the cap, so that nobody is buried while covering for a colleague.

- **Priority:** Must
- **Personas:** Owner, Manager
- **Unit:** core
- **Traceability:** Brief 9, You decide; FR-9.2 to FR-9.4; SRS-F22, D-1, D-4

Acceptance criteria:

- **AC-F2.1** Given two eligible colleagues with 3 and 4 open orders and 2 orders to move, when the leave is approved, then the first goes to the one with 3, then the counts are 4 and 4 and the second goes to the one who checked in earlier. Test: `recounts open orders after each move`
- **AC-F2.2** Given two eligible colleagues with the same count, when an order moves, then it goes to the one who checked in earlier today. Test: `breaks a tie by the earliest check-in`
- **AC-F2.3** Given every eligible colleague holds 15 open orders and the cap is 15, when an order moves, then it goes to the manager, with history reason cap_reached. Test: `sends the order to the manager when every colleague is at the cap`
- **AC-F2.4** Given a colleague on approved leave today, one not checked in, and one checked out, when an order moves, then none of them receives it. Test: `skips colleagues on leave, not checked in or checked out`
- **AC-F2.5** Given every eligible colleague is at the cap and the manager is on approved leave today, when an order moves, then it waits without an owner and the owner gets a notice. Test: `keeps the order waiting when the manager is on leave too`

### Story F3: Keep orders waiting when nobody is eligible

As an owner, I want to be told when an order has nobody to take it, so that I can step in before the customer waits.

- **Priority:** Must
- **Personas:** Owner
- **Unit:** core
- **Traceability:** Brief 11; FR-11.1; SRS-F22, SRS-F24

Acceptance criteria:

- **AC-F3.1** Given no salesperson is checked in, when Nusrat's leave is approved, then her open orders wait without an owner and I get one in-app notice listing them. Test: `keeps orders waiting and tells the owner when nobody is checked in`
- **AC-F3.2** Given only Tanvir (not trained) is checked in, when the leave is approved, then the school order waits while the other orders move to Tanvir. Test: `keeps a school order waiting when no trained colleague is checked in`
- **AC-F3.3** Given 3 waiting orders, when the manager opens the unowned list, then all 3 are listed, oldest first. Test: `lists unowned orders for the manager`

### Story F4: Move waiting orders at the next check-in

As a salesperson, I want to receive waiting orders I am eligible for when I check in, so that they stop waiting as soon as someone can take them.

- **Priority:** Must
- **Personas:** Salesperson, Owner
- **Unit:** core
- **Traceability:** Brief 11; FR-11.2, FR-11.3; SRS-F23, D-13

Acceptance criteria:

- **AC-F4.1** (browser) Given the school order is waiting, when Rahim (trained) checks in, then it moves to him with a follow-up due the next working day and a notice. Test: `moves a waiting order at the next eligible check-in`
- **AC-F4.2** Given only the school order is waiting, when Tanvir (not trained) checks in, then it keeps waiting. Test: `keeps a school order waiting at an untrained check-in`
- **AC-F4.3** Given Rahim holds 14 open orders with a cap of 15 and 3 orders wait, when he checks in, then only 1 moves to him and 2 keep waiting. Test: `moves waiting orders only up to the cap`
- **AC-F4.4** Given Nusrat took a new order after her leave was approved, and today is the first day of the leave, when a colleague checks in, then the order leaves Nusrat and moves to the colleague if eligible, or waits. Test: `moves orders still held by someone on leave at the next check-in`

### Story F5: Route a book fair enquiry to the person at the stall

As a salesperson, I want to type an enquiry at the book fair stall and have it go to whoever is on the stall shift, so that no school's details are lost at the fair again.

- **Priority:** Must
- **Personas:** Salesperson, Owner
- **Unit:** hr
- **Traceability:** Brief 10; FR-10.1 to FR-10.3; SRS-F20

Acceptance criteria:

- **AC-F5.1** (browser) Given Rahim is rostered at the stall from 10:00 to 14:00 on Sunday 27 December and checked in, when an enquiry with source book fair is entered at 11:00, then Rahim owns it with a follow-up due Monday 28 December. Test: `sends a book fair enquiry to the person at the stall`
- **AC-F5.2** Given Rahim's stall shift ends at 14:00, when a book fair enquiry is entered at 14:00, then it does not go to Rahim. Test: `does not count a shift's end time as at the stall`
- **AC-F5.3** Given nobody eligible is at the stall, when a book fair enquiry is entered, then it waits without an owner and the owner gets a notice. Test: `keeps a book fair enquiry waiting when nobody is at the stall`
- **AC-F5.4** Given only Tanvir (not trained) is at the stall, when a school's book fair enquiry is entered, then it waits for a trained colleague. Test: `keeps a school's book fair enquiry for a trained colleague`
- **AC-F5.5** Given Rahim with 4 open orders and Tanvir with 2 are both on the stall shift and checked in, when a person's book fair enquiry is entered, then Tanvir owns it. Test: `gives a book fair enquiry to the person at the stall with the fewest open orders`
- **AC-F5.6** Given only Rahim is at the stall, he holds 15 open orders and the cap is 15, when a book fair enquiry is entered, then it waits without an owner and the owner gets a notice. Test: `keeps a book fair enquiry waiting when the person at the stall is at the cap`

### Story F6: Keep the owner history after a cancel

As an owner, I want to see who held each order and why, even after the leave is cancelled, so that I can answer any customer's question about who handled them.

- **Priority:** Must
- **Personas:** Owner, Manager
- **Unit:** core
- **Traceability:** Brief 12; FR-12.1, FR-12.2; SRS-F17, SRS-F25

Acceptance criteria:

- **AC-F6.1** Given Nusrat's orders moved to Rahim when her leave was approved, when she cancels the leave, then the orders stay with Rahim. Test: `keeps moved orders with the colleague when leave is cancelled`
- **AC-F6.2** Given an order moved from Nusrat to Rahim, when I open its history, then I see Nusrat to Rahim, reason leave_approved, who approved and when. Test: `shows who held each order and why`
- **AC-F6.3** Given an owner history row, when anyone tries to change or delete it in the database, then the database refuses. Test: `keeps the owner history append-only`

### Story F7: Change an owner by hand

As a manager, I want to give an open or waiting order to a salesperson I choose, so that I can share out orders above the cap and settle the ones nobody could take.

- **Priority:** Must
- **Personas:** Manager, Owner
- **Unit:** crm
- **Traceability:** Brief 3, 9; FR-3.5 to FR-3.7; SRS-F11, D-15

Acceptance criteria:

- **AC-F7.1** Given a waiting school order, when I give it to Rahim, who is trained, then Rahim owns it with its follow-up date unchanged, gets a notice, and the history shows reason manual. Test: `gives a waiting order to a chosen salesperson`
- **AC-F7.2** Given a school's order, when I give it to Tanvir, who is not trained, then it is refused with 409 OWNER_NOT_ELIGIBLE. Test: `refuses giving a school order to an untrained salesperson`
- **AC-F7.3** Given I am a salesperson, when I try to change an owner, then it is refused with 403. Test: `refuses an owner change to a salesperson`
- **AC-F7.4** Given a won or lost enquiry, when I try to change its owner by hand, then it is refused with 409 ENQUIRY_CLOSED. Test: `refuses changing the owner of a closed enquiry`

## Epic G: Platform: access, errors, time, money, language, notices

### Story G1: Get clear errors

As an employee, I want to see what is wrong with my input in plain words, so that I can fix it without help.

- **Priority:** Must
- **Personas:** All
- **Unit:** core
- **Traceability:** Brief Common rules; NFR-1, NFR-2; SRS-N01, SRS-N02

Acceptance criteria:

- **AC-G1.1** Given a request with two bad fields, when I send it, then the answer is 422 problem+json listing both fields, with no stack trace. Test: `answers 422 naming every bad field without a stack trace`
- **AC-G1.2** Given an unexpected server error, when it happens, then the answer is 500 with a request id and no stack trace. Test: `hides internal errors behind a request id`

### Story G2: See Dhaka time and taka everywhere

As an employee, I want to see every date in Dhaka time and every amount in taka, so that nobody misreads a deadline or a price.

- **Priority:** Must
- **Personas:** All
- **Unit:** core, web
- **Traceability:** Brief Common rules; NFR-3, NFR-4; SRS-N04, SRS-N05

Acceptance criteria:

- **AC-G2.1** Given an amount of 120000 taka, when it is shown, then it reads ৳ 1,20,000. Test: `formats taka with the sign and Bangladeshi grouping`
- **AC-G2.2** Given a check-in at 03:30 UTC, when it is shown, then it reads 09:30 Dhaka time. Test: `shows times in Dhaka time`
- **AC-G2.3** Given 18:30 UTC on 31 December, when the Dhaka date is worked out, then it is 1 January. Test: `judges dates in Dhaka time`

### Story G3: Read my notices

As an employee, I want to see my unread notices and mark them read, so that I never miss a moved order or a leave decision.

- **Priority:** Must
- **Personas:** All
- **Unit:** crm, web
- **Traceability:** Brief 9, 10, 11; FR-13.1; SRS-F26

Acceptance criteria:

- **AC-G3.1** Given 2 unread notices, when I open the bell and mark one read, then the unread count goes from 2 to 1. Test: `marks a notice read and updates the unread count`
- **AC-G3.2** Given a notice for someone else, when I mark it read by its id, then the answer is 404. Test: `answers 404 for someone else's notice`
- **AC-G3.3** Given unread notices of mine and of a colleague, when I mark all as read, then mine are read, the ones read before keep their time, and the colleague's stay unread. Test: `marks all my notices read and nobody else's`
- **AC-G3.4** Given a leave request or a cancelled leave of Nusrat, when Kamal reads the notice, then it names Nusrat and opens the leave approvals, not Kamal's own leave. Test: `says whose leave a notice is about and opens the right page`
- **AC-G3.5** Given an unread notice, when I open it from the bell, then I am on the page it is about, the panel is closed and the unread count is one lower. Test: `opens the newest notices from the bell and marks the opened one read`
- **AC-G3.6** Given the keyboard only, when I open the bell, press Escape or open a notice, then the panel opens and closes, and Escape returns me to the bell. Test: `reads a leave request from the bell with the keyboard`

### Story G4: Use the screens in Bangla, on a phone and with the keyboard

As an employee, I want to use the app on my phone, with the keyboard, and with Bangla labels, so that everyone in the shop can use it.

- **Priority:** Should
- **Personas:** All
- **Unit:** web
- **Traceability:** Brief Common rules; FR-13.3, NFR-8; SRS-N09, SRS-F29

Acceptance criteria:

- **AC-G4.1** Given the label language is English, when I switch to Bangla, then the main labels show in Bangla and stay after a reload. Test: `switches the main labels to Bangla`
- **AC-G4.2** (browser) Given a 360 px wide screen, when I open My enquiries, then the list shows as cards with no sideways scrolling. Test: `fits the enquiry list on a phone`
- **AC-G4.3** (browser) Given only a keyboard, when I sign in and open the follow-ups due today, then every control is reachable with Tab and shows a focus ring. Test: `signs in and opens follow-ups with the keyboard only`
- **AC-G4.4** (browser) Given I am staff, when I open the enquiries address directly, then I see a not-allowed message and no CRM link in the menu. Test: `hides CRM screens from staff`

### Story G5: Keep a history of key changes

As an owner, I want to see who changed key records and when, so that I can trust the records.

- **Priority:** Must
- **Personas:** Owner
- **Unit:** core
- **Traceability:** Brief 12, common rules; FR-13.4; SRS-F27

Acceptance criteria:

- **AC-G5.1** Given a leave approval, a roster change and a stage change, when they are saved, then each has an audit row with actor, time and before and after values. Test: `records key changes in the history`
- **AC-G5.2** Given a request with a password and a phone number, when it is logged, then the log shows neither. Test: `keeps passwords and personal data out of the logs`
