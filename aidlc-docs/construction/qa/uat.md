# User acceptance test

BMAD agent: Dev

These are the shop's own situations, told by Farhana Kabir, the owner. We play each one on the running app with fresh demo data, and Farhana's words at the end decide the result: Yes, or No with the bug number.

| ID | Situation, in the owner's words | What we do | Farhana says yes when | Result |
|---|---|---|---|---|
| UAT-01 | "In January a school asked for books, our salesperson went on leave, and nobody called. The school bought elsewhere. Never again." | Kamal approves Nusrat's leave | "I can see that the 300 textbooks went to Rahim, and Rahim knows to call the next working day." | Yes |
| UAT-02 | "Schools are difficult. Only someone who knows how to work with them should take them." | Rahim checks out, then Kamal approves Nusrat's leave | "The school order did not go to Tanvir." | Yes |
| UAT-03 | "If nobody can take an order, tell me. Don't hide it." | Everyone in sales checks out, then Kamal approves the leave | "I got one notice with the names of the orders." | Yes |
| UAT-04 | "When the right person walks in, the order should go to them. I don't want to remember it." | A trained salesperson checks in while the school order waits | "It moved by itself, and the person was told." | Yes |
| UAT-05 | "At the book fair we write names on paper and lose them." | Tanvir types in an enquiry from the stall while Rahim is on the stall shift | "Rahim has it at once, with a date to call back." | Yes |
| UAT-06 | "Don't bury one person in work." | The limit is set to 2 open orders, then Kamal approves the leave | "The order that was too much for Rahim went to Kamal." | Yes |
| UAT-07 | "Leave gets cancelled. Then I want no fight about who has the order." | Nusrat cancels the leave | "Rahim keeps it, and the history shows how it got there." | Yes |
| UAT-08 | "I want to know who was not called back." | Kamal opens the late list | "Library shelf refill is there, and the weekend was not counted." | Yes |
| UAT-09 | "At the end of the month, show me who won what, and why we lost." | Farhana opens and prints the report for this month | "I see the amounts in taka, and that we lost one because of the price." | Yes |
| UAT-10 | "Leave must be fair. Nobody approves their own." | Kamal asks for leave and tries to approve it | "It came to me." | Yes |
| UAT-11 | "Nobody works two places at once." | Kamal plans Rahim in the shop during the stall shift | "The system refused." | Yes |
| UAT-12 | "The cashier has no time and reads Bangla." | Shirin switches to Bangla and checks in on a phone | "It took a few seconds." | Yes |
| UAT-13 | "Customers trust us with their phone numbers. The till doesn't need them." | Shirin opens the address of the customer list | "Shirin cannot see it." | Yes |

## Decision

| Question | Answer |
|---|---|
| Which version was tested | `main` with pull request 22 and the fixes of this QA pull request, on 23 December 2026 |
| How it was played | In Chromium with fresh demo data for each group of scenarios, one window per person, at the demo time 22 December 2026, 11:00. UAT-12 on a phone screen of 360 px |
| First round | 12 of 13. UAT-03 failed, because the notice did not name the orders (BUG-015) |
| Second round | 13 of 13, after the fix in pull request 22 |
| Accepted by the owner's role | Waiting for the final read-through on the finished `main` |
| Open points | None |
