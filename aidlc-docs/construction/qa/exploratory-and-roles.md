# Exploratory and role testing

BMAD agent: Dev

## Role testing

Sign in as each role and open each area from the menu and by its address. "Refused" means a not-allowed message on the screen and 403 from the API. "Not found" means 404, because the role may use the area but this record belongs to someone else.

| ID | Area | Owner | Manager | Salesperson | Staff | Result |
|---|---|---|---|---|---|---|
| RT-01 | Employees and settings | Yes | Refused | Refused | Refused | Pass |
| RT-02 | Customers | Yes | Yes | Yes | Refused | Pass |
| RT-03 | A colleague's enquiry or follow-up, by its address | Yes | Yes | Not found | Refused | Pass |
| RT-04 | Late list, unowned list, change of owner | Yes | Yes | Refused | Refused | Pass |
| RT-05 | Monthly report | All rows | All rows | Own row | Refused | Pass |
| RT-06 | Ask for leave | Refused | Yes | Yes | Yes | Pass |
| RT-07 | A colleague's leave request, by its address | Yes | Yes | Not found | Not found | Pass |
| RT-08 | Approve or refuse a cashier's leave | Yes | Yes | Refused | Refused | Pass |
| RT-09 | Approve the manager's leave | Yes | Refused, it is their own | Refused | Refused | Pass |
| RT-10 | Roster: view | All | All | Own | Own | Pass |
| RT-11 | Roster: add and remove | Yes | Yes | Refused | Refused | Pass |
| RT-12 | Missing check-outs | Yes | Yes | Refused | Refused | Pass |
| RT-13 | A notice for someone else | Not found | Not found | Not found | Not found | Pass |
| RT-14 | Any area without a sign-in | 401 | 401 | 401 | 401 | Pass |

## Exploratory sessions

Each session has one goal and a time limit. We write down what we tried and what surprised us, and every fault goes to `bugs.md`.

| Session | Goal | Ideas to try | Time | Notes | Result |
|---|---|---|---|---|---|
| 1 | Two people act at the same moment | Approve and cancel the same leave; two check-ins at once; give an order to someone who is being deactivated; complete a follow-up while the order closes | 45 min | On PostgreSQL, 40 follow-ups completed while the order closed, 40 while it moved, 25 orders given to someone being deactivated, 25 leaves approved and cancelled together, 8 check-ins and 6 equal leave requests at once. No order stayed behind, no balance was wrong, only one check-in and one request were saved, and there were no deadlocks | Pass |
| 2 | Follow one order through a whole week | Record, move by leave, give back by hand, win; compare the history with what happened | 30 min | The school order moved from Nusrat to Rahim by leave, and Rahim completed a follow-up and won it. Giving it back to Nusrat was refused, because she is not trained for schools. The history shows who, when and why | Pass |
| 3 | Break the forms | Empty, very long, Bangla digits, emoji, double click on save, back button after save, lost connection | 30 min | A double click saves once. Blank titles, negative and broken values are refused, and what was typed stays after a lost connection. Code in a name shows as plain text. A phone number in Bangla digits is refused with a message | Pass |
| 4 | Days and time | Friday, Saturday, the last day of the month and the year, a page left open past midnight | 30 min | Played on Thursday 31 December at 21:00 and Friday 1 January. The report starts a new month, leave is counted per year, the roster week starts on Sunday, and a page left open past midnight shows the new day when Today is opened again | Pass |
| 5 | Phone, keyboard and screen reader | 360 px, Bangla labels, long names, Tab order, focus after closing a dialog | 30 min | At 360 px every page fits, also in Bangla, and every button and field is at least 40 px high. Tab goes from the skip link through the menu to the page, the focus is always visible, and it returns to the button after a window is closed. Every field and button has a name. A very long customer name made the list too wide (BUG-016), and some numbers stayed in English digits (BUG-017). Both are fixed. We did not listen to the pages with a real screen reader | Pass |
| 6 | Printing | Report and leave letter with Bangla names, on A4 and as a PDF | 15 min | The report in both languages and Shirin's leave letter in Bangla each print on one A4 page without the menu and buttons. Names, dates, numbers and the taka sign are right in the PDF | Pass |
