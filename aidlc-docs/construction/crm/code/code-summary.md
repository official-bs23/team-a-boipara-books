# Code Summary: crm

The crm unit covers stories A1 to A5, B1 to B3, F7 and G3. Its screens and the print view of the report are in the web unit.

| Part | Code | What it does | Tests |
|---|---|---|---|
| Customers | `api/src/customers/` | Create, edit, list and search customers; contacts; the customer history | `customers.api.spec.ts` |
| Enquiries | `api/src/enquiries/enquiries.*`, `stage.rules.ts` | Record with the first follow-up, list, change the stage or the owner, history | `enquiries.api.spec.ts`, `follow-ups-and-owner.api.spec.ts`, `stage.rules.spec.ts` |
| Follow-ups | `api/src/enquiries/follow-ups.*` | Complete with the next date, list, late list | `follow-ups-and-owner.api.spec.ts`, `properties.spec.ts` |
| Monthly report | `api/src/reports/` | Won, lost and open per person, `unowned` and `team` | `reports.api.spec.ts`, `report.rules.spec.ts` |
| Notices | `api/src/notifications/` | Own list, unread count, mark one or all read | `notifications.api.spec.ts` |

## Points to know
- **Locks (AD-4).** Giving an enquiry to a person locks the person first, then the enquiry, then its follow-up. An order cannot go to someone who is being deactivated at the same moment.
- **Owner changes (AD-2).** `OwnershipService` is the only code that changes the owner of an open enquiry. The book fair choice is `StallService.pickOwner` of the hr unit.
- **Report owners.** A closed enquiry counts for its owner. An open one counts for the person who held it at the end of the month, from `enquiry_owner_history`, so a past month reads the same after an order moves.
- **Report totals.** `buildReport` is a pure function. A property-based test checks that all rows and `unowned` add up to `team`.
- **Notices.** Reading a notice twice keeps the first time. A notice for someone else answers 404, and "mark all" changes only the unread notices of the caller. A notice about leave carries the name of the person.
