# Manual test cases

BMAD agent: Dev

74 cases on the running app with the demo data, in the order of `test-plan.md`. Each one names the acceptance criteria it covers. Together with the last table, all 165 criteria are covered. The value that passes and the value that fails for each criterion are in `qa-checkpoints.md`.

A result is Pass, Fail with the bug number, or Not run.

The cases were run on 23 December 2026 in four rounds, by script in Chromium on the demo data. Round 1 covered the pages that were ready. Round 2 covered the Today page, the notice bell, the monthly report, the leave letter, and the cases that need every page. In round 1 the notices were read through the API, because the bell came later. Round 3 repeated the cases and the acceptance scenarios on the final look with the sales charts. Round 4 repeated them once more with the new bell, and added TC-707 to TC-709. A failed case is run again after its fix.

## Part 1: Sign-in and employees

Fresh demo data.

| ID | Role | Steps | Expected | Covers | Result |
|---|---|---|---|---|---|
| TC-001 | Salesperson | Sign in as Nusrat with the demo password. Reload the page. | The Today screen opens, and she is still signed in after the reload. | AC-C1.1 | Pass |
| TC-002 | Nobody | Sign in with a wrong password, then with an email that does not exist. | Both show the same message, and it does not say which part was wrong. | AC-C1.2 | Pass |
| TC-003 | Nobody | Enter a wrong password 5 times for one email, then try a sixth time. | The sixth try says there were too many tries. | AC-C1.5 | Pass |
| TC-004 | Owner | Add a salesperson, trained for school accounts. Add another person with the same email in capital letters. | The first is saved. The second is refused because the email is taken. | AC-C2.1, AC-C2.3 | Pass |
| TC-005 | Owner | Try to mark Shirin (staff) as trained for school accounts. | The form refuses it beside that field. | AC-C2.4 | Pass |
| TC-006 | Owner | Deactivate Nusrat, who has open enquiries. | It is refused, and the message says she still has open enquiries. | AC-C2.5 | Pass |
| TC-007 | Owner | Add a cashier. Give them a shift tomorrow and pending leave. Deactivate them, then try to sign in as them. | The shift is gone, the leave is cancelled, and the sign-in is refused. | AC-C1.3, AC-C2.6 | Pass |
| TC-008 | Owner | Set the open orders cap to 0, then to 10. | 0 is refused beside the field. 10 is saved. | AC-C3.2 | Pass |

## Part 2: Customers and enquiries

Fresh demo data. "Next Sunday" means the next Sunday after today.

| ID | Role | Steps | Expected | Covers | Result |
|---|---|---|---|---|---|
| TC-101 | Salesperson | Add the school "Udayan School" with a phone. Then try to save a customer without a name. | The first is saved. The second is refused beside the name. | AC-A1.1, AC-A1.2 | Pass |
| TC-102 | Salesperson | Add a customer named "রহমান স্টোর". Search for "রহমান". | The customer is found, and the name is exactly as typed. | AC-A1.3, AC-A2.1 | Pass |
| TC-103 | Salesperson | Search for 01711000101, 01711-000101 and +880 1711 000101. | Each search finds Udayan School (demo). | AC-A2.1 | Pass |
| TC-104 | Salesperson | Open Udayan School (demo) and log a call with a note. | The call shows at the top of the history with her name and the time. Both enquiries show stage, value and owner. | AC-A2.2, AC-A2.3 | Pass |
| TC-105 | Salesperson | Paste an address of more than 300 characters. | It is refused beside the address. | AC-A1.5 | Pass |
| TC-106 | Manager | Change Pathshala Book Corner (demo) to a school. | It is saved, and Tanvir still owns "Monthly novels order". | AC-A1.6 | Pass |
| TC-107 | Manager | Go through the customer list page by page. | The pages follow each other without repeats, and the total is right. | AC-A2.4 | Pass |
| TC-201 | Salesperson | Record "300 class-six textbooks" worth 120000 for a school, with the first follow-up next Sunday. Open its history. | It is saved as new, she owns it, the value reads ৳ 1,20,000, and the history starts with reason created. | AC-A3.1, AC-A3.11, AC-G2.1 | Pass |
| TC-202 | Salesperson | Record an enquiry without a customer, then one with a value of 1000000000. | Each is refused beside the field. | AC-A3.3, AC-A3.9 | Pass |
| TC-203 | Salesperson | Choose the next Friday, then the next Saturday, as the first follow-up. | Both are refused because they are not working days. | AC-A3.2 | Pass |
| TC-204 | Manager | Record an enquiry without choosing a salesperson, then choose Rahim. | The first is refused beside the salesperson. The second belongs to Rahim, who gets a notice. | AC-A3.5, AC-A3.6 | Pass |
| TC-205 | Manager | Record an enquiry for a school and choose Tanvir, who is not trained. | It is refused because Tanvir cannot take it. | AC-A3.7 | Pass |
| TC-206 | Salesperson | As Nusrat, move "Story books for the reading corner" to quotation, then to won. | Won is not offered while it is new. After won, the follow-up is closed and no stage can be chosen any more. | AC-A4.1, AC-A4.2, AC-A4.5, AC-A4.6 | Pass |
| TC-207 | Salesperson | As Rahim, move "150 drawing books and crayons" to lost without a reason, then with reason other and no note, then with a note in Bangla. | The first two are refused beside the field. The third is saved, and the note is exactly as typed. | AC-A4.3, AC-A4.4 | Pass |
| TC-208 | Salesperson | Open the enquiry list, choose stage quotation and sort by next follow-up. Compare with a colleague's list. | Only her own quotations show, earliest follow-up first. | AC-A5.1, AC-A5.2 | Pass |

## Part 3: Follow-ups and the monthly report

Fresh demo data, because the report counts what is there.

| ID | Role | Steps | Expected | Covers | Result |
|---|---|---|---|---|---|
| TC-301 | Manager | Open the monthly report for this month. | Rahim: won 1, ৳ 36,000. Tanvir: won 1, ৳ 9,800. Nusrat: won 1, ৳ 18,000, and lost 1 for price. All rows add up to the team. | AC-B3.1, AC-B3.5 | Pass |
| TC-302 | Salesperson | Complete a follow-up with an outcome and the next date on Sunday. | It is done, and one new follow-up is due on Sunday. | AC-B1.1 | Pass |
| TC-303 | Salesperson | Complete a follow-up without a next date, then with a Saturday. | Both are refused beside the date. | AC-B1.2, AC-B1.3 | Pass |
| TC-304 | Manager | Open the late list. | "Library shelf refill" shows as 3 working days late with Rahim as owner. Friday and Saturday are not counted. | AC-B2.1, AC-B2.2 | Pass |
| TC-305 | Salesperson | Open the follow-ups due today in two windows. Complete the same one in both. | The second window says it is already closed. Overdue ones come before those due today. | AC-B1.4, AC-B1.5 | Pass |
| TC-306 | Salesperson | Open the monthly report as Tanvir. | Only his own row shows. | AC-B3.3 | Pass |
| TC-307 | Manager | Open the report of the last month, then try to choose the next month. | The last month opens. The next month cannot be chosen or is refused. | AC-B3.2, AC-B3.7 | Pass |
| TC-308 | Manager | Open the print view of the report. | The month, the names and the amounts with ৳ are readable, and Bangla letters are joined correctly. | AC-B3.6 | Pass |

## Part 4: Leave

Fresh demo data.

| ID | Role | Steps | Expected | Covers | Result |
|---|---|---|---|---|---|
| TC-401 | Salesperson | As Tanvir, ask for leave from the next Thursday to the Sunday after it. | The form counts 2 working days before sending, and the request is pending. | AC-D1.1, AC-D1.2 | Pass |
| TC-402 | Salesperson | Ask for leave on a Friday and Saturday only, then from yesterday, then over the end of the year. | Each is refused beside the date. | AC-D1.4, AC-D1.6, AC-D1.10 | Pass |
| TC-403 | Salesperson | Ask for more working days than are left. Then ask for days that overlap a pending request. | Both are refused, each with its own message. | AC-D1.3, AC-D1.5 | Pass |
| TC-404 | Manager | Open the notices after TC-401, then the requests. | There is one new request to approve. The owner has no notice of it. | AC-D1.7 | Pass |
| TC-405 | Manager | Refuse the request of TC-401 with the note "Book fair week". Try to approve it afterwards. | Tanvir gets a notice with the refusal, the balance is unchanged, and it can no longer be approved. | AC-D2.4, AC-D2.7 | Pass |
| TC-406 | Manager | Give Shirin a shift from 16:00 to 20:00 next Sunday. As Shirin, ask for leave on that day. Approve it. | The answer shows the removed shift, Shirin gets a notice, and her balance drops by the days. | AC-D2.1, AC-D2.5 | Pass |
| TC-407 | Manager | Ask for leave as the manager and try to approve it. Then approve it as the owner. | The manager cannot approve it. The owner can. | AC-D2.3 | Pass |
| TC-408 | Owner | Approve a request of a cashier. Look for a way to request leave as the owner. | The approval works. The owner has no leave request form. | AC-D1.12, AC-D2.10 | Pass |
| TC-409 | Salesperson | Open the leave letter of Shirin, whose name is in Bangla, after TC-406. Open the letter of a pending request. | The letter shows the name, dates and days in Bangla letters that join correctly. The pending one shows only a message. | AC-D5.1, AC-D5.2 | Pass |
| TC-410 | Salesperson | Cancel approved leave that has not started. Then cancel a pending request. | Both are cancelled, the days return, and the person on the other side gets a notice. | AC-D3.1, AC-D3.5, AC-D3.9 | Pass |
| TC-411 | Manager | Approve leave of a cashier for today only, then cancel it as the manager. | It is cancelled, the days return, and the requester gets a notice. | AC-D3.4, AC-D3.6, AC-D3.10 | Pass |
| TC-412 | Owner | Cancel the approved leave of TC-406 and open the roster. | It is cancelled. The removed shift does not come back, and the manager can add it again. | AC-D3.7, AC-D3.8 | Pass |

## Part 5: Attendance and roster

Fresh demo data.

| ID | Role | Steps | Expected | Covers | Result |
|---|---|---|---|---|---|
| TC-501 | Staff | As Shirin, check in, then look for a second check-in. | The time shows in Dhaka time, and she cannot check in twice. | AC-E1.1, AC-E1.2, AC-G2.2 | Pass |
| TC-502 | Staff | As Jamal, look for check-out before checking in today. Check in, then check out. | Check-out works only after check-in, and only once. | AC-E1.3, AC-E1.5, AC-E1.6 | Pass |
| TC-503 | Manager | Approve leave for a cashier for today. As the cashier, check in. | It is refused because they are on leave. | AC-E1.4 | Pass |
| TC-504 | Manager | Open the missing check-outs. | Jamal's last working day is listed. Today is not. | AC-E2.1 | Pass |
| TC-505 | Staff | As Shirin, open the attendance, leave and roster screens. | She sees only her own records and cannot add a shift. | AC-E1.7, AC-E3.6 | Pass |
| TC-506 | Manager | Roster Rahim at the book fair stall next Sunday from 10:00 to 14:00. Add 13:00 to 17:00, then 14:00 to 18:00. | The first and the last are saved. The one in the middle is refused as an overlap. | AC-E3.1, AC-E3.2, AC-E3.3 | Pass |
| TC-507 | Manager | Roster someone on a day of approved leave, then yesterday, then from 14:00 to 10:00. | Each is refused with its own message. | AC-E3.4, AC-E3.9, AC-E3.10 | Pass |
| TC-508 | Manager | Remove a shift and move to the next and the last week. | The shift is gone, and each week starts on Sunday. | AC-E3.5, AC-E3.7 | Pass |
| TC-509 | Staff | As Mitu, ask for leave for today, then check in while it is pending. As the manager, roster Mitu today. | Both are allowed, because only approved leave counts. | AC-D4.1 | Pass |

## Part 6: Orders never left behind

Fresh demo data before TC-601, TC-604, TC-607, TC-609 and TC-611. These cases matter most.

| ID | Role | Steps | Expected | Covers | Result |
|---|---|---|---|---|---|
| TC-601 | Manager | Approve Nusrat's leave. | "300 class-six textbooks" goes to Rahim, who is trained. "Story books for the reading corner" goes to Tanvir, who has the fewest open orders. The result names both. | AC-F1.1, AC-F1.2 | Pass |
| TC-602 | Salesperson | Sign in as Rahim, then as Tanvir. | Each has a notice and a follow-up due the next working day. Nusrat's lost enquiry stays with her. | AC-F1.3, AC-F1.5 | Pass |
| TC-603 | Manager | As Nusrat, cancel the leave. Open the history of the school order as the manager. | The order stays with Rahim. The history shows Nusrat to Rahim, who approved, when and why. | AC-F6.1, AC-F6.2 | Pass |
| TC-604 | Manager | Check out Rahim and Tanvir. Approve Nusrat's leave. | Both orders wait without an owner, and the owner gets one notice that lists them. | AC-F3.1, AC-F2.4 | Pass |
| TC-605 | Manager | Open the unowned list after TC-604. | Both orders are listed, oldest first, with the one that waited before. | AC-F3.3 | Pass |
| TC-606 | Manager | Give the waiting school order to Tanvir, then to Rahim. | Tanvir is refused because he is not trained. Rahim gets it with the same follow-up date and a notice. | AC-F7.1, AC-F7.2 | Pass |
| TC-607 | Manager | Check out Rahim only. Approve Nusrat's leave. | The school order waits. The other order goes to Tanvir. | AC-F3.2 | Pass |
| TC-608 | Owner | Add a trained salesperson. As that person, check in. | The waiting school order moves to them, with a notice and a follow-up due the next working day. | AC-F4.1 | Pass |
| TC-609 | Owner | Set the cap to 2. As the manager, approve Nusrat's leave. | Rahim holds 2, so the school order goes to the manager. Tanvir holds 1 and gets the other one. | AC-F2.3, AC-C3.1 | Pass |
| TC-610 | Salesperson | As Rahim, who holds 2 orders at a cap of 2, record a new enquiry. | It is saved with him as owner, because the cap limits only automatic moves. | AC-A3.10 | Pass |
| TC-611 | Salesperson | As Tanvir, record an enquiry with source book fair while Rahim is on the stall shift and checked in. | Rahim owns it, with a notice and a follow-up due the next working day. | AC-F5.1 | Pass |
| TC-612 | Manager | Check out Rahim. Record another enquiry with source book fair. | It waits without an owner, and the owner gets a notice. | AC-F5.3 | Pass |
| TC-613 | Manager | Move that waiting enquiry to lost with a reason. Open the monthly report. | It is closed and counts in the Unowned row. | AC-A4.7 | Pass |

## Part 7: Screens for everyone

Any demo data.

| ID | Role | Steps | Expected | Covers | Result |
|---|---|---|---|---|---|
| TC-701 | Everyone | Switch the labels to Bangla and reload. | The main labels show in Bangla and stay after the reload. | AC-G4.1 | Pass |
| TC-702 | Salesperson | Open every screen on a phone 360 px wide. | Nothing scrolls sideways, and lists show as cards. | AC-G4.2 | Pass |
| TC-703 | Salesperson | Sign in and complete a follow-up with the keyboard only. | Every control is reached with Tab and shows a clear focus ring. Esc closes dialogs. | AC-G4.3 | Pass |
| TC-704 | Staff | As Shirin, open the address of the enquiry list directly. | A message says this is not allowed, and the menu has no customer or enquiry links. | AC-G4.4 | Pass |
| TC-705 | Salesperson | As Rahim, after an order moved to him, open the bell and open the notice. | The order opens, the bell closes and its number drops by one. The notices page says that a colleague is going on leave. | AC-G3.1, AC-G3.5 | Pass |
| TC-706 | Salesperson | Send a form with two mistakes. | Both messages show, each beside its field, and the typed values stay. | AC-G1.1 | Pass |
| TC-707 | Manager | As Kamal, open the bell and choose "Mark all as read". | The number on the bell goes, and every notice on the notices page is read. | AC-G3.3 | Pass |
| TC-708 | Staff, then Manager | Cancel approved leave as Shirin, then open the bell as Kamal and open the notice. | The notice names Shirin and opens the leave approvals. | AC-G3.4 | Pass |
| TC-709 | Manager | Open the bell with Enter, press Escape, open it again and open a notice with Enter. | Escape closes the bell and the focus stays on it. The page of the notice opens. | AC-G3.6 | Pass |

## Checked by automated tests only

These need a set clock, exact counts or a direct request, so a person cannot repeat them easily on the demo data. Each has a named test in `qa-checkpoints.md`.

| Criteria | Why |
|---|---|
| AC-A1.4, AC-A3.4, AC-A3.8, AC-A5.3, AC-B2.3, AC-C1.4, AC-C2.2, AC-D1.8, AC-D2.2, AC-F7.3, AC-G3.2 | Access by role and record. Also part of role testing |
| AC-B2.4, AC-B3.4, AC-B3.8, AC-G2.3 | Months and midnight in Dhaka need a set clock |
| AC-D1.9, AC-D1.11, AC-D2.6, AC-D2.8, AC-D2.9, AC-D3.2, AC-D3.3 | Leave balances and dates that the demo data does not have |
| AC-D4.2, AC-D4.3, AC-E1.8, AC-E2.2, AC-E3.8 | Attendance and roster on set days |
| AC-F1.4, AC-F2.1, AC-F2.2, AC-F2.5, AC-F4.2, AC-F4.3, AC-F4.4 | Moves with exact counts, times or a failure half way |
| AC-F5.2, AC-F5.4, AC-F5.5, AC-F5.6 | Stall shifts at exact times and counts |
| AC-F6.3, AC-F7.4, AC-G1.2, AC-G5.1, AC-G5.2 | Database rules, server errors, history rows and logs |
