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
