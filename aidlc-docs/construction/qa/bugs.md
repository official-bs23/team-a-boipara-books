# Bug log

BMAD agent: Dev

The severities are explained in `test-plan.md`. Every fixed bug names the test that would have caught it.

| ID | Severity | Bug | Steps to repeat | Status | Regression test |
|---|---|---|---|---|---|
| BUG-001 | Critical | An order given to a salesperson at the moment they are deactivated stays with them | Send the change of owner and the deactivation at the same time; 25 of 25 orders stayed behind on PostgreSQL 16 | Fixed in pull request 11 | The test database has one connection, so this is repeated by script in exploratory session 1 |
| BUG-002 | Medium | Completing a follow-up deadlocks with a change of stage or owner, and only the retry saves it | Send both at the same time on PostgreSQL | Fixed in pull request 11 | Same script |
| BUG-003 | Medium | Saving a customer without any change answers 500 | Send `PATCH /customers/{id}` with `{}` | Fixed in pull request 8 | `updates a customer and answers 404 for unknown ids` |
| BUG-004 | Medium | A customer is not found when the phone is typed without the dash | Search for 01711000101 | Fixed in pull request 11 | `finds a customer by phone with or without dashes and the country code` |
| BUG-005 | Low | Searching for 880 finds every phone with a zero | Search for 880 or +880 | Fixed with this document | `finds a customer by phone with or without dashes and the country code` |
| BUG-006 | Low | The history of a lost enquiry does not say why it was lost | Move an enquiry to lost and open its history | Fixed in pull request 11 | `shows why an enquiry was lost in its history, without the note` |
| BUG-007 | Medium | Refusing and cancelling the same leave at the same moment deadlocks | Send both at the same time on PostgreSQL | Fixed in pull request 15 | Repeated by script in exploratory session 1 |
| BUG-008 | High | A salesperson who saves a book fair enquiry sees that it could not be found, although it was saved | As Tanvir, save an enquiry with source book fair | Fixed in pull request 20 | `a salesperson sees who received a book fair enquiry` |
| BUG-009 | Medium | A page that a role may not open shows the Today page without a message | As Shirin, open `/enquiries` | Fixed in pull request 22 | `hides CRM screens from staff` |
| BUG-010 | Medium | The lost reason starts at Price, so a hurried click records a wrong reason and the report counts it | Choose the stage Lost on an enquiry | Fixed in pull request 22 | `does not send a quotation value when marking an enquiry lost` |
| BUG-011 | Low | The page of a lost enquiry does not show why it was lost, although the API sends the reason and the note | Move an enquiry to lost and open it | Fixed in pull request 22 | `shows the reason and note on a lost enquiry` |
| BUG-012 | Low | A value that is too high and a follow-up on a Saturday are reported one after the other, not together | Save an enquiry with both mistakes | Fixed with this document | `names a value that is too high and a weekend date in one answer` |
| BUG-013 | Low | The window to approve or refuse leave shows a question mark between the two dates | Approve Nusrat's leave as the manager | Fixed in pull request 22 | `shows moved and waiting orders after approving leave` |
| BUG-014 | Low | The Today page offers Check in again after a reload; a second try is refused | As Mitu, check in on Today and reload | Fixed in pull request 22 | `checks in once a day` |
| BUG-015 | Medium | The notice about waiting orders does not name the orders, although the API sends their titles (AC-F3.1) | Check out everyone in sales, approve Nusrat's leave, then open the notices as the owner | Fixed in pull request 22 | `lists the titles of all waiting orders in a notice` |
| BUG-016 | Low | A very long name without spaces makes the customer list wider than the screen | Save a customer whose name is one word of 110 letters and open the list | Fixed in pull request 22 | `wraps a long unbroken customer name on phone and laptop` |
| BUG-017 | Low | Some numbers stay in English digits when the language is Bangla | As Shirin, switch to Bangla and check in; the message, the notice count and the shift times show it | Fixed in pull request 22 | `shows Bangla digits for unread counts, check-in results and shift times` |
| BUG-018 | Medium | The manager's notice about cancelled leave says neither whose leave it is nor opens the approvals; it opens the manager's own leave | Cancel approved leave as Shirin, then open the notice as Kamal | Fixed in pull request 25 | `says whose leave a notice is about and opens the right page` |
| BUG-019 | Low | Approved leave that is already over still shows Cancel leave, which is always refused | As Nusrat, open Leave and look at a day off of last week | Fixed with the full demo data | `offers to cancel leave only until it is over` |
