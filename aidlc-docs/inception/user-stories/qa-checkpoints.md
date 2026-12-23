# QA checkpoints

BMAD agent: Dev

One checkpoint per acceptance criterion, with a value that passes and a value that fails. Together they are the regression suite: one command (`make test`) runs every test before each push, and every fixed bug adds a checkpoint and a test. Checkpoints marked (browser) also run in Playwright.

| ID | Story | Checkpoint | Passes | Fails | Test |
|---|---|---|---|---|---|
| QA-001 | A1 (AC-A1.1) | The customer is saved and returned with 201 | name, type school, phone: 201 | type "college": 422 naming type | `creates a customer with a name, type and phone` |
| QA-002 | A1 (AC-A1.2) | It is refused with 422 naming name | name "Udayan School": 201 | name empty: 422 naming name | `rejects a customer without a name with 422 naming name` |
| QA-003 | A1 (AC-A1.3) | The Bangla name is returned exactly as sent | "উদয়ন বিদ্যালয়" returned as sent | any changed character fails | `saves a Bangla customer name unchanged` |
| QA-004 | A1 (AC-A1.4) | It is refused with 403 | salesperson: 201 | staff: 403 | `refuses customer changes to staff with 403` |
| QA-005 | A2 (AC-A2.1) | The customer is in the results | "রহমান": found | "রহিম": not found | `finds a customer by a Bangla name` |
| QA-006 | A2 (AC-A2.2) | I see both enquiries with stage, value and owner and the 3 contacts, newest first | newest contact first | oldest first fails | `shows a customer's enquiries and contacts newest first` |
| QA-007 | A2 (AC-A2.3) | The contact is saved with me and the time, and appears in the history | kind call with note: 201 | kind "fax": 422 naming kind | `logs a contact on the customer history` |
| QA-008 | A2 (AC-A2.4) | I get customers 51 to 100 and total_pages 4 | page_size 50: 50 rows | page_size 101: 422 naming page_size | `pages the customer list` |
| QA-009 | A3 (AC-A3.1) | It is saved with me as owner, stage new, and one pending follow-up on 27 December (browser) | owner me, stage new, 1 pending follow-up | no follow-up or another owner fails | `creates an enquiry owned by me with one pending follow-up` |
| QA-010 | A3 (AC-A3.2) | It is refused with 422 NOT_A_WORKING_DAY naming first_follow_up_on | Sunday 27 December: 201 | Friday 25 December: 422 | `refuses a first follow-up on a Friday or Saturday` |
| QA-011 | A3 (AC-A3.3) | It is refused with 422 naming customer_id | customer_id given: 201 | customer_id missing: 422 | `rejects an enquiry without a customer with 422 naming customer_id` |
| QA-012 | A3 (AC-A3.4) | The answer is 404 | own enquiry: 200 | colleague's enquiry: 404 | `answers 404 for another salesperson's enquiry` |
| QA-013 | A4 (AC-A4.1) | Its stage is quotation | value ৳ 1,20,000: quotation | value ৳ 0: 422 naming estimated_value | `moves a new enquiry to quotation` |
| QA-014 | A4 (AC-A4.2) | Its stage is won, closed_at is set and the follow-up is closed | follow-up status closed | follow-up still pending fails | `closes the pending follow-up when an enquiry is won` |
| QA-015 | A4 (AC-A4.3) | It is refused with 422 naming lost_reason | reason bought_elsewhere: lost | no reason: 422 naming lost_reason | `refuses a lost enquiry without a reason` |
| QA-016 | A4 (AC-A4.4) | It is refused with 422 naming lost_note | other with note: lost | other without note: 422 naming lost_note | `requires a note when the lost reason is other` |
| QA-017 | A4 (AC-A4.5) | It is refused with 409 INVALID_STAGE_CHANGE | quotation to won: 200 | new to won: 409 | `refuses won straight from new` |
| QA-018 | A4 (AC-A4.6) | It is refused with 409 INVALID_STAGE_CHANGE | open enquiry: changes | won to lost: 409 | `keeps won and lost final` |
| QA-019 | A5 (AC-A5.1) | Only quotation enquiries come back, earliest follow-up first | stage quotation only | a new enquiry in the list fails | `filters enquiries by stage and sorts by next follow-up` |
| QA-020 | A5 (AC-A5.2) | Only my own enquiries come back | own only | a colleague's enquiry in the list fails | `lists only a salesperson's own enquiries` |
| QA-021 | A5 (AC-A5.3) | It is refused with 403 | manager with owner_id: 200 | salesperson with owner_id: 403 | `refuses the owner filter to a salesperson` |
| QA-022 | B1 (AC-B1.1) | It is done and a new pending follow-up on 28 December exists (browser) | 1 done, 1 pending on 28 December | 2 pending follow-ups fails | `completes a follow-up and creates the next one` |
| QA-023 | B1 (AC-B1.2) | It is refused with 422 naming next_follow_up_on | date given: 200 | date missing: 422 | `requires the next follow-up date on an open enquiry` |
| QA-024 | B1 (AC-B1.3) | It is refused with 422 NOT_A_WORKING_DAY | Sunday 27 December: 200 | Saturday 26 December: 422 | `refuses a next follow-up on a weekend day` |
| QA-025 | B2 (AC-B2.1) | It is listed as 2 working days late | Monday 21 December: listed | not listed fails | `lists a follow-up due Thursday as late on Monday` |
| QA-026 | B2 (AC-B2.2) | It is not listed, because Friday and Saturday do not count | Sunday 20 December: not listed | listed fails | `does not count Friday and Saturday as late days` |
| QA-027 | B2 (AC-B2.3) | It is refused with 403 | manager: 200 | salesperson: 403 | `refuses the late list to a salesperson` |
| QA-028 | B2 (AC-B2.4) | It is listed with no owner | listed, no owner | missing from the list fails | `lists a waiting order on the late list` |
| QA-029 | B3 (AC-B3.1) | Rahim's row shows won 2, ৳ 1,50,000, lost 1 (price 1) and open 3, and the team row adds every salesperson | Rahim: 2, ৳ 1,50,000, 1, 3 | any other count fails | `reports won, lost and open enquiries per salesperson` |
| QA-030 | B3 (AC-B3.2) | It counts in December, not November | December: counted | November: counted fails | `counts a win by its Dhaka month` |
| QA-031 | B3 (AC-B3.3) | I see only my own row | own row only | a colleague's row fails | `shows a salesperson only their own report row` |
| QA-032 | B3 (AC-B3.4) | It is refused with 422 naming month | 2026-12: 200 | 2026-13: 422 | `rejects an invalid report month` |
| QA-033 | B3 (AC-B3.5) | They show in an Unowned row and the manager's row, and all rows add up to the team row | rows add up to the team row | team row larger than the rows fails | `adds unowned and manager enquiries to the team total` |
| QA-034 | B3 (AC-B3.6) | It shows the month, her Bangla name and the amounts with ৳ in a Bangla font | Bangla name and ৳ visible | missing or broken glyphs fail | `prints the monthly report with Bangla names` |
| QA-035 | C1 (AC-C1.1) | I get an access token and a refresh token (browser) | right password: 200 with tokens | wrong password: 401 | `signs in with email and password` |
| QA-036 | C1 (AC-C1.2) | Both answer 401 with the same message | same message for both | different messages fail | `answers 401 with one message for any failed sign-in` |
| QA-037 | C1 (AC-C1.3) | The answer is 401 | active: 200 | deactivated: 401 | `refuses sign-in to a deactivated employee` |
| QA-038 | C1 (AC-C1.4) | The answer is 401 | valid token: 200 | no token: 401 | `answers 401 without a valid token` |
| QA-039 | C1 (AC-C1.5) | The answer is 429 | 5th failure: 401 | 6th try: 429 | `limits repeated failed sign-ins` |
| QA-040 | C2 (AC-C2.1) | He is saved with 201 and his password is stored only as a hash | hash stored, plain password nowhere | plain password in the row fails | `creates an employee and stores only a password hash` |
| QA-041 | C2 (AC-C2.2) | It is refused with 403 | owner: 201 | manager: 403 | `refuses employee changes to the manager` |
| QA-042 | C2 (AC-C2.3) | It is refused with 409 EMAIL_TAKEN | new email: 201 | same email in another case: 409 | `refuses a duplicate login email` |
| QA-043 | C2 (AC-C2.4) | It is refused with 422 naming trained_for_schools | salesperson: saved | staff: 422 | `allows the school training flag only for salespeople` |
| QA-044 | C2 (AC-C2.5) | It is refused with 409 HAS_OPEN_ENQUIRIES | no open enquiries: 200 | 1 open enquiry: 409 | `refuses to deactivate a salesperson with open enquiries` |
| QA-045 | C3 (AC-C3.1) | The next reassignment uses 10 | 10: saved and used | 15 still used fails | `uses the open orders cap set by the owner` |
| QA-046 | C3 (AC-C3.2) | It is refused with 422 naming open_orders_cap | 1: saved | 0: 422 | `rejects a cap below 1` |
| QA-047 | D1 (AC-D1.1) | It is saved as pending for 5 working days | 5 days | 7 days fails | `counts a Sunday to Thursday request as 5 working days` |
| QA-048 | D1 (AC-D1.2) | It counts 2 working days, because Friday and Saturday are skipped | 2 days | 4 days fails | `skips Friday and Saturday when counting leave` |
| QA-049 | D1 (AC-D1.3) | It is refused with 422 LEAVE_EXCEEDS_BALANCE | 3 days: 201 | 4 days: 422 | `refuses leave longer than the balance` |
| QA-050 | D1 (AC-D1.4) | It is refused with 422 naming end_on | 30 to 31 December: 201 | 30 December to 3 January: 422 | `refuses leave that crosses a calendar year` |
| QA-051 | D1 (AC-D1.5) | It is refused with 409 LEAVE_OVERLAP | 30 to 31 December: 201 | 29 to 30 December: 409 | `refuses leave that overlaps my own leave` |
| QA-052 | D1 (AC-D1.6) | It is refused with 422 naming start_on | start 22 December: 201 | start 21 December: 422 | `refuses leave that starts in the past` |
| QA-053 | D1 (AC-D1.7) | The manager gets a notice of a new request to approve, and the owner does not | manager: 1 notice | no notice, or one for the owner, fails | `notifies the approver of a new leave request` |
| QA-054 | D1 (AC-D1.8) | The answer is 404 | own request: 200 | colleague's: 404 | `answers 404 for a colleague's leave request` |
| QA-055 | D2 (AC-D2.1) | It is approved, the cashier gets a notice and the balance drops by its days | approved, notice sent | still pending fails | `approves a leave request and notifies the requester` |
| QA-056 | D2 (AC-D2.2) | It is refused with 403 | manager: 200 | staff: 403 | `refuses leave approval to staff` |
| QA-057 | D2 (AC-D2.3) | It is refused with 403 SELF_APPROVAL, and only the owner can approve it | owner approves: 200 | manager self: 403 | `refuses approving your own leave` |
| QA-058 | D2 (AC-D2.4) | It is refused, the balance is unchanged and the requester gets a notice | balance unchanged | balance reduced fails | `refuses a leave request without using the balance` |
| QA-059 | D2 (AC-D2.5) | The shift is removed and shown to me as removed | shift gone, listed in removed_shifts | shift still in the roster fails | `removes shifts on the days of approved leave` |
| QA-060 | D2 (AC-D2.6) | It is refused with 409 LEAVE_ENDED | last day today: 200 | last day yesterday: 409 | `refuses approving leave after its last day` |
| QA-061 | D3 (AC-D3.1) | It is cancelled and the 5 days return to my balance | 5 days back | days not returned fails | `returns the days of cancelled leave to the balance` |
| QA-062 | D3 (AC-D3.2) | It is refused with 409 LEAVE_ENDED | before last day: 200 | after last day: 409 | `refuses cancelling leave after its last day` |
| QA-063 | D3 (AC-D3.3) | 2 days count as taken and 3 days return to my balance | 3 days back | 5 days back fails | `returns only the days not taken when leave is cancelled part way` |
| QA-064 | D3 (AC-D3.4) | It is cancelled and her days return | manager: 200 | another salesperson: 404 | `lets the approver cancel leave` |
| QA-065 | D4 (AC-D4.1) | Both succeed | check-in 201, roster 201 | 409 fails | `lets a person with pending leave check in and be rostered` |
| QA-066 | D4 (AC-D4.2) | Tanvir can still receive her orders | Tanvir receives orders | Tanvir skipped fails | `keeps a person with refused leave eligible for orders` |
| QA-067 | D4 (AC-D4.3) | Her open orders stay with her | orders unchanged | orders moved fails | `does not move orders for pending leave` |
| QA-068 | D5 (AC-D5.1) | The letter shows the name, dates and days in a Bangla font | Bangla name visible in the print view | missing or broken glyphs fail | `prints a leave letter with a Bangla name` |
| QA-069 | D5 (AC-D5.2) | There is no letter, only a message that it is not approved yet | approved: letter | pending: no letter | `prints a letter only for approved leave` |
| QA-070 | E1 (AC-E1.1) | It is saved with the time (browser) | first check-in: 201 | missing row fails | `checks in once a day` |
| QA-071 | E1 (AC-E1.2) | It is refused with 409 ALREADY_CHECKED_IN | first: 201 | second: 409 | `refuses a second check-in on the same day` |
| QA-072 | E1 (AC-E1.3) | It is refused with 409 NOT_CHECKED_IN | after check-in: 200 | without: 409 | `refuses a check-out without a check-in` |
| QA-073 | E1 (AC-E1.4) | It is refused with 409 ON_LEAVE | no leave: 201 | approved leave: 409 | `refuses a check-in on a day of approved leave` |
| QA-074 | E2 (AC-E2.1) | His day is listed | listed | not listed fails | `lists a day without a check-out` |
| QA-075 | E2 (AC-E2.2) | Rahim is not treated as checked in now | Rahim skipped | Rahim receives orders fails | `does not count yesterday's open check-in as checked in now` |
| QA-076 | E3 (AC-E3.1) | The entry is saved and shows in GET /roster?week=2026-12-27 | 201, in the week | missing from the week fails | `creates a roster entry at the book fair stall` |
| QA-077 | E3 (AC-E3.2) | It is refused with 409 ROSTER_OVERLAP | 14:00 to 18:00: 201 | 13:00 to 17:00: 409 | `refuses a roster entry that overlaps another` |
| QA-078 | E3 (AC-E3.3) | It is saved, because a shift does not include its end time | 14:00 to 18:00: 201 | 409 fails | `allows back-to-back shifts` |
| QA-079 | E3 (AC-E3.4) | It is refused with 409 ON_LEAVE | 29 December: 201 | 28 December: 409 | `refuses a roster entry on a day of approved leave` |
| QA-080 | E3 (AC-E3.5) | It is refused with 422 naming week | 2026-12-27: 200 | 2026-12-28: 422 | `requires the roster week to start on a Sunday` |
| QA-081 | E3 (AC-E3.6) | I see only my own shifts, and adding is refused with 403 | own shifts; add 403 | others' shifts or 201 fail | `shows staff only their own shifts and refuses roster changes` |
| QA-082 | E3 (AC-E3.7) | It is gone from the week and the removal is in the change history | entry gone, history row | entry still listed fails | `removes a roster entry` |
| QA-083 | F1 (AC-F1.1) | The school order moves to Rahim, not Tanvir (browser) | owner Rahim | owner Tanvir fails | `moves a school order only to a colleague trained for school accounts` |
| QA-084 | F1 (AC-F1.2) | It moves to Tanvir, who has the fewest open orders | owner Tanvir | owner Rahim fails | `moves open orders to the checked-in colleague with the fewest open orders` |
| QA-085 | F1 (AC-F1.3) | Each new owner has a pending follow-up due Sunday 27 December and an in-app notice (browser) | due 27 December, 1 notice each | due 25 December fails | `gives the colleague a notice and a follow-up due the next working day` |
| QA-086 | F1 (AC-F1.4) | Nothing is saved: the leave is still pending and no order moved | leave pending, orders unchanged | approved with half the orders moved fails | `rolls back the approval when moving the orders fails` |
| QA-087 | F1 (AC-F1.5) | They keep Nusrat as owner | won stays with Nusrat | won moved fails | `moves only open orders` |
| QA-088 | F2 (AC-F2.1) | The first goes to the one with 3, then the counts are 4 and 4 and the second goes to the one who checked in earlier | second order by check-in time | second order by the old counts fails | `recounts open orders after each move` |
| QA-089 | F2 (AC-F2.2) | It goes to the one who checked in earlier today | earlier check-in wins | later wins fails | `breaks a tie by the earliest check-in` |
| QA-090 | F2 (AC-F2.3) | It goes to the manager, with history reason cap_reached | owner manager | 16 orders for a colleague fails | `sends the order to the manager when every colleague is at the cap` |
| QA-091 | F2 (AC-F2.4) | None of them receives it | skipped | any of them receives it fails | `skips colleagues on leave, not checked in or checked out` |
| QA-092 | F2 (AC-F2.5) | It waits without an owner and the owner gets a notice | waiting, 1 notice | owner manager fails | `keeps the order waiting when the manager is on leave too` |
| QA-093 | F3 (AC-F3.1) | Her open orders wait without an owner and I get one in-app notice listing them | waiting, 1 notice | owner set or no notice fails | `keeps orders waiting and tells the owner when nobody is checked in` |
| QA-094 | F3 (AC-F3.2) | The school order waits while the other orders move to Tanvir | school waits, others move | school to Tanvir fails | `keeps a school order waiting when no trained colleague is checked in` |
| QA-095 | F3 (AC-F3.3) | All 3 are listed, oldest first | 3 listed | fewer fails | `lists unowned orders for the manager` |
| QA-096 | F4 (AC-F4.1) | It moves to him with a follow-up due the next working day and a notice (browser) | owner Rahim, follow-up, notice | still waiting fails | `moves a waiting order at the next eligible check-in` |
| QA-097 | F4 (AC-F4.2) | It keeps waiting | still waiting | owner Tanvir fails | `keeps a school order waiting at an untrained check-in` |
| QA-098 | F4 (AC-F4.3) | Only 1 moves to him and 2 keep waiting | 1 moved, 2 waiting | 3 moved fails | `moves waiting orders only up to the cap` |
| QA-099 | F4 (AC-F4.4) | The order leaves Nusrat and moves to the colleague if eligible, or waits | owner the colleague, or waiting | owner still Nusrat fails | `moves orders still held by someone on leave at the next check-in` |
| QA-100 | F5 (AC-F5.1) | Rahim owns it with a follow-up due Monday 28 December (browser) | owner Rahim, due 28 December | owner the typist fails | `sends a book fair enquiry to the person at the stall` |
| QA-101 | F5 (AC-F5.2) | It does not go to Rahim | not Rahim | Rahim fails | `does not count a shift's end time as at the stall` |
| QA-102 | F5 (AC-F5.3) | It waits without an owner and the owner gets a notice | waiting, notice | owner set fails | `keeps a book fair enquiry waiting when nobody is at the stall` |
| QA-103 | F5 (AC-F5.4) | It waits for a trained colleague | waiting | owner Tanvir fails | `keeps a school's book fair enquiry for a trained colleague` |
| QA-104 | F6 (AC-F6.1) | The orders stay with Rahim | owner Rahim | owner Nusrat fails | `keeps moved orders with the colleague when leave is cancelled` |
| QA-105 | F6 (AC-F6.2) | I see Nusrat to Rahim, reason leave_approved, who approved and when | 1 history row with reason | no row fails | `shows who held each order and why` |
| QA-106 | F6 (AC-F6.3) | The database refuses | update refused | update succeeds fails | `keeps the owner history append-only` |
| QA-107 | F7 (AC-F7.1) | Rahim owns it with its follow-up date unchanged, gets a notice, and the history shows reason manual | owner Rahim, reason manual | no history row fails | `gives a waiting order to a chosen salesperson` |
| QA-108 | F7 (AC-F7.2) | It is refused with 409 OWNER_NOT_ELIGIBLE | Rahim: 200 | Tanvir: 409 | `refuses giving a school order to an untrained salesperson` |
| QA-109 | F7 (AC-F7.3) | It is refused with 403 | manager: 200 | salesperson: 403 | `refuses an owner change to a salesperson` |
| QA-110 | G1 (AC-G1.1) | The answer is 422 problem+json listing both fields, with no stack trace | 2 fields named | stack trace in body fails | `answers 422 naming every bad field without a stack trace` |
| QA-111 | G1 (AC-G1.2) | The answer is 500 with a request id and no stack trace | request_id, no trace | trace in body fails | `hides internal errors behind a request id` |
| QA-112 | G2 (AC-G2.1) | It reads ৳ 1,20,000 | ৳ 1,20,000 | ৳ 120,000 fails | `formats taka with the sign and Bangladeshi grouping` |
| QA-113 | G2 (AC-G2.2) | It reads 09:30 Dhaka time | 09:30 | 03:30 fails | `shows times in Dhaka time` |
| QA-114 | G2 (AC-G2.3) | It is 1 January | 1 January | 31 December fails | `judges dates in Dhaka time` |
| QA-115 | G3 (AC-G3.1) | The unread count goes from 2 to 1 | 2 then 1 | still 2 fails | `marks a notice read and updates the unread count` |
| QA-116 | G3 (AC-G3.2) | The answer is 404 | own: 204 | other's: 404 | `answers 404 for someone else's notice` |
| QA-117 | G4 (AC-G4.1) | The main labels show in Bangla and stay after a reload | Bangla labels | English after reload fails | `switches the main labels to Bangla` |
| QA-118 | G4 (AC-G4.2) | The list shows as cards with no sideways scrolling (browser) | no horizontal scroll | horizontal scroll fails | `fits the enquiry list on a phone` |
| QA-119 | G4 (AC-G4.3) | Every control is reachable with Tab and shows a focus ring (browser) | reachable | a control not reachable fails | `signs in and opens follow-ups with the keyboard only` |
| QA-120 | G4 (AC-G4.4) | I see a not-allowed message and no CRM link in the menu (browser) | not allowed | enquiry list shown fails | `hides CRM screens from staff` |
| QA-121 | G5 (AC-G5.1) | Each has an audit row with actor, time and before and after values | 3 audit rows | missing row fails | `records key changes in the history` |
| QA-122 | G5 (AC-G5.2) | The log shows neither | redacted | value in log fails | `keeps passwords and personal data out of the logs` |
| QA-123 | D2 (AC-D2.7) | It is refused with 409 LEAVE_DECIDED and stays refused | pending: 200 | already refused: 409 | `refuses deciding a leave request twice` |
| QA-124 | E1 (AC-E1.5) | The time is saved and I no longer count as checked in now | check-out time saved | still checked in now fails | `checks out once a day` |
| QA-125 | E1 (AC-E1.6) | It is refused with 409 ALREADY_CHECKED_OUT | first: 200 | second: 409 | `refuses a second check-out on the same day` |
| QA-126 | D1 (AC-D1.9) | It is saved as pending, because it uses the balance of 2027 | January 2027: 201 | a day left in December 2026: 422 | `counts leave against the balance of its own year` |
| QA-127 | D1 (AC-D1.10) | It is refused with 422 naming end_on | Thursday 24 to Saturday 26 December: 201 | Friday 25 to Saturday 26 December: 422 | `refuses leave without a working day` |
| QA-128 | D1 (AC-D1.11) | It is refused with 422 naming reason | 500 characters: 201 | 501 characters: 422 | `refuses a leave reason longer than 500 characters` |
| QA-129 | D1 (AC-D1.12) | It is refused with 403 | manager: 201 | owner: 403 | `refuses a leave request from the owner` |
| QA-130 | D2 (AC-D2.8) | It is approved, because the request does not count against itself | 200, 0 days left | 422 fails | `approves leave that uses the whole balance` |
| QA-131 | D2 (AC-D2.9) | It is refused with 422 LEAVE_EXCEEDS_BALANCE and stays pending | balance of 5 days: 200 | balance of 3 days: 422 | `checks the balance again when leave is approved` |
| QA-132 | D3 (AC-D3.5) | No day counts as taken | 0 days taken | 2 days taken fails | `uses no days when pending leave is cancelled` |
| QA-133 | D3 (AC-D3.6) | It is cancelled, 4 days count as taken and 1 day returns | 200, 1 day back | 409 LEAVE_ENDED fails | `lets leave be cancelled on its last day` |
| QA-134 | D3 (AC-D3.7) | The shift stays removed and the manager can add it again | shift gone; adding it: 201 | shift back by itself fails | `does not bring back removed shifts when leave is cancelled` |
| QA-135 | E3 (AC-E3.8) | It is refused with 422 naming employee_id | active employee: 201 | unknown or deactivated: 422 | `refuses a roster entry for an unknown or deactivated employee` |
| QA-136 | E3 (AC-E3.9) | It is refused with 422 naming end_time or start_time | 10:00 to 14:00: 201 | 14:00 to 10:00: 422 naming end_time; 10:15 to 14:00: 422 naming start_time | `refuses a shift that ends before it starts or is not in 30-minute steps` |
| QA-137 | F5 (AC-F5.5) | Tanvir owns it | owner Tanvir | owner Rahim fails | `gives a book fair enquiry to the person at the stall with the fewest open orders` |
| QA-138 | F5 (AC-F5.6) | It waits without an owner and the owner gets a notice | waiting, notice | owner Rahim or the manager fails | `keeps a book fair enquiry waiting when the person at the stall is at the cap` |
| QA-139 | E1 (AC-E1.7) | I see only my own | own rows only | a colleague's row in either list fails | `lists only their own leave and attendance for staff and salespeople` |
| QA-140 | A3 (AC-A3.5) | Rahim owns it, gets an order_moved notice, and the owner history has reason created | owner Rahim, notice, reason created | manager as owner or missing notice fails | `lets the manager create an enquiry for a chosen salesperson` |
| QA-141 | A3 (AC-A3.6) | It is refused with 422 naming owner_id | with owner_id: 201 | without owner_id: 422 naming owner_id | `requires owner_id when a manager or owner creates an enquiry` |
| QA-142 | A3 (AC-A3.7) | It is refused with 409 OWNER_NOT_ELIGIBLE | eligible salesperson: 201 | untrained, inactive or on-leave: 409 OWNER_NOT_ELIGIBLE | `refuses creating an enquiry for an ineligible salesperson` |
| QA-143 | A3 (AC-A3.8) | It is refused with 403 | without owner_id: 201 | salesperson sending owner_id: 403 | `refuses owner_id from a salesperson creating an enquiry` |
| QA-144 | B1 (AC-B1.4) | It is refused with 409 FOLLOW_UP_CLOSED (other's answers 404 first) | pending: 200 | already done/moved/closed: 409 FOLLOW_UP_CLOSED; other's: 404 | `refuses completing a follow-up that is already closed` |
| QA-145 | F7 (AC-F7.4) | It is refused with 409 ENQUIRY_CLOSED | open or waiting: 200 | won or lost: 409 ENQUIRY_CLOSED | `refuses changing the owner of a closed enquiry` |
| QA-146 | A1 (AC-A1.5) | It is refused with 422 naming address | 300 characters: 201 | 301 characters: 422 | `refuses customer details that are too long` |
| QA-147 | A1 (AC-A1.6) | Tanvir still owns it | owner Tanvir | owner changed, or waiting, fails | `keeps the owner when a customer becomes a school` |
| QA-148 | A3 (AC-A3.9) | It is refused with 422 naming customer_id or estimated_value | ৳ 99,99,99,999: 201 | unknown customer: 422 naming customer_id; ৳ 1,00,00,00,000: 422 naming estimated_value | `refuses an unknown customer or a value that is too large` |
| QA-149 | A3 (AC-A3.10) | It is saved with me as owner | 201, 16 open | a refusal, or the manager as owner, fails | `lets a salesperson at the cap record a new enquiry` |
| QA-150 | A3 (AC-A3.11) | The first row shows me with reason created | 1 row, reason created | an empty history fails | `starts the owner history of a new enquiry` |
| QA-151 | A4 (AC-A4.7) | It is closed, no longer waits and counts as unowned | 200, waiting false, Unowned lost 1 | a 500, or still on the unowned list, fails | `lets the manager close a waiting enquiry` |
| QA-152 | B1 (AC-B1.5) | I get my own from yesterday and today, oldest first | 2 rows, yesterday first | tomorrow's or a colleague's row fails | `lists my follow-ups due today or earlier` |
| QA-153 | B3 (AC-B3.7) | It is refused with 422 naming month | 2026-12: 200 | 2027-01: 422 | `refuses a report for a future month` |
| QA-154 | B3 (AC-B3.8) | They have a row in November only | November: row with won 1 | missing in November, or an empty row in December, fails | `reports someone who has left only in months with numbers` |
| QA-155 | C2 (AC-C2.6) | Tomorrow's shift is gone, the leave is cancelled and last week's shift stays | shift gone, leave cancelled | either one left, or last week's shift gone, fails | `removes coming shifts and pending leave when an employee is deactivated` |
| QA-156 | D2 (AC-D2.10) | It is approved and the cashier gets a notice | owner, cashier's request: 200 | 404 for the owner fails | `lets the owner approve leave of salespeople and staff` |
| QA-157 | D3 (AC-D3.8) | It is cancelled and her days return | owner, Nusrat's leave: 200 | 404 for the owner fails | `lets the owner cancel anyone's leave` |
| QA-158 | E1 (AC-E1.8) | It is saved and I count as checked in now | Friday 25 December without a shift: 201 | refused because of the weekend or the roster fails | `allows a check-in on a weekend day without a shift` |
| QA-159 | E3 (AC-E3.10) | It is refused with 422 naming date | 22 December: 201 | 21 December: 422 naming date | `refuses a shift on a past date` |
| QA-160 | D3 (AC-D3.9) | The person who approved it gets a notice; the manager while it was pending | approved by the owner: owner 1 notice; pending: manager 1 notice | no notice, or one for the requester, fails | `notifies the approver when the requester cancels leave` |
| QA-161 | D3 (AC-D3.10) | Nusrat gets a notice that it was cancelled | Nusrat: 1 notice, status cancelled | no notice fails | `notifies the requester when the approver cancels leave` |
| QA-162 | G3 (AC-G3.3) | Mine are read, the colleague's stay unread | me: 0 unread | colleague: 1 unread; 0 fails | `marks all my notices read and nobody else's` |
| QA-163 | G3 (AC-G3.4) | The notice names Nusrat and opens the leave approvals | opens /leave-approvals | opening the manager's own leave fails | `says whose leave a notice is about and opens the right page` |
| QA-164 | G3 (AC-G3.5) | The page opens, the panel closes and the count drops by one | 1 then 0 | still 1, or the panel still open, fails | `opens the newest notices from the bell and marks the opened one read` |
| QA-165 | G3 (AC-G3.6) | Enter opens the bell and a notice, Escape closes the panel | focus is back on the bell | a panel that stays open, or lost focus, fails | `reads a leave request from the bell with the keyboard` |
