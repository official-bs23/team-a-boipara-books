# Business Requirements Document (BRD)

BMAD agent: Analyst

## Business problem

Boipara Books sells books, stationery and gifts in its shop and online. It has 2 sales staff, 3 cashiers and 2 store staff, and runs a stall at a two-week book fair every year. Its biggest orders come from schools that buy textbooks for a whole class each term. Today it keeps everything in notebooks and email, so each enquiry lives in one person's head.

Two events show what this costs:

1. **The January order.** A school asked for 300 class-six textbooks. Its salesperson went on leave for a week, nobody else knew, and the school bought elsewhere. The shop lost its largest kind of sale because leave and customer work were never connected.
2. **The book fair.** Schools left their details at the stall and nobody called them back. Nobody owned those contacts, so nobody followed up.

Beneath both is one gap: the shop cannot see who is at work, who owns which customer, and what is waiting for a reply.

## Business goals

| ID | Goal | Brief requirement |
|---|---|---|
| BG-1 | No open enquiry is ever left with someone who is away: it moves to a colleague at work the moment leave is approved. | 9, 11, 12 |
| BG-2 | School orders are handled only by staff trained for school accounts. | 5, 9, 10 |
| BG-3 | Every enquiry, including every book fair contact, has an owner and a next follow-up date, and the manager sees the late ones. | 2, 3, 10 |
| BG-4 | The owner and manager see each salesperson's results every month. | 4 |
| BG-5 | Leave, attendance and the roster are kept in one place, with leave counted fairly in working days against a yearly balance. | 6, 7, 8 |
| BG-6 | Every change of owner and every key decision can be traced to a person and a time. | 12 |

## Stakeholders

| Stakeholder | Role in the system | Interest |
|---|---|---|
| Shop owner | owner | Never loses a school order again; sees waiting orders and results; manages employees |
| Manager | manager | Approves leave, builds the roster, sees late follow-ups and the monthly report |
| Salespeople (2) | salesperson | Own enquiries and follow-ups; receive a colleague's orders when covering |
| Cashiers (3) and store staff (2) | staff | Check in and out, request leave, see their roster |
| Customers: schools, shops, people | none | Get a reply and a follow-up, whoever is at work |
| Course trainer (checker) | none | Reads the repository, runs the tests and the app from a fresh clone |

## Scope

- CRM: customers with type and history, enquiries with stages and lost reasons, owners and follow-ups, the late follow-up list, the monthly report per salesperson.
- HR: employees with department, role, login and the school-trained flag; leave in working days against a yearly balance with approval and cancel; check-in and check-out; a weekly roster including the book fair stall.
- Together: moving open orders when leave is approved, routing book fair enquiries to the person at the stall, waiting orders that move at the next eligible check-in, and the owner history kept after a cancel.
- In-app notices, print views in Bangla and English, and a full change history.

## Out of scope

Hiring, performance reviews, payroll, half-day leave, monthly hours reports, point of sale, stock, the online shop and accounting (from the brief). Public holidays, several leave types, email or SMS notices, and importing the old notebooks are also out of scope.

## Success measures

| ID | Measure | Target |
|---|---|---|
| SM-1 | Waiting enquiries left without an owner after a check-in by a colleague who is eligible and below the cap | 0 |
| SM-2 | Open enquiries, waiting ones included, without a pending follow-up | 0 |
| SM-3 | Time from leave approval to the colleague's notice | Same transaction (immediate) |
| SM-4 | Book fair enquiries with an owner or listed as waiting, with a follow-up the next working day | 100% |
| SM-5 | School enquiries moved to an untrained salesperson | 0 |
| SM-6 | The January story replayed in the demo: the school's order lands with a trained colleague, who has a follow-up the next working day | Passes in the browser test |
| SM-7 | Open enquiries still held by a person on approved leave after the first check-in of the day | 0 |

## Business rules

| ID | Rule | Source |
|---|---|---|
| BR-1 | Friday and Saturday are the weekend; only working days count for leave and follow-ups. | Common rules |
| BR-2 | Dates and deadlines are judged in Dhaka time (UTC+6). | Common rules |
| BR-3 | Each user sees only their own records, and the manager the team's; anyone else's record answers 404. | Common rules |
| BR-4 | Names, letters and searches work in Bangla and English, from saving to printing. | Common rules |
| BR-5 | Only approved leave counts; pending, refused or cancelled leave never makes a person absent. | Common rules |
| BR-6 | Every open enquiry has one owner and a next follow-up date; a lost one has a reason. | Common rules, brief 2 and 3 |
| BR-7 | Money is in taka and shown with its sign. | Common rules |
| BR-8 | Enquiry stages: new, quotation, won, lost; won and lost are final. | Brief 2 |
| BR-9 | A follow-up two working days late is listed for the manager. | Brief 3 |
| BR-10 | Leave never exceeds the yearly balance. | Brief 6 |
| BR-11 | A roster entry never overlaps another entry of the same person or their approved leave. | Brief 8 |
| BR-12 | On leave approval, open orders move to a checked-in colleague with the fewest open orders; school orders only to a trained colleague; the colleague gets a notice and a follow-up due the next working day. | Brief 9 |
| BR-13 | A book fair enquiry goes to the person rostered at the stall at that moment. | Brief 10 |
| BR-14 | With nobody eligible checked in, orders wait without an owner, the owner is told, and they move at the next eligible check-in. | Brief 11 |
| BR-15 | Cancelled leave does not move orders back; the history of who held each order is kept. | Brief 12 |
| BR-16 | A person may hold at most 15 open orders before the next goes to the manager instead. | Team decision ("You decide") |

## Assumptions and constraints

- Boipara has one team led by the manager; the owner sees everything.
- Each employee has one login; roles are owner, manager, salesperson and staff (cashiers and store staff are staff).
- One manager is active at a time; orders above the cap go to that person.
- The yearly balance defaults to 20 working days per calendar year and can be changed by the owner.
- The demo data adds a third salesperson so the trained-for-schools rule is visible; the real shop has two.
- The system is built from scratch with no data migration, and runs with one `docker compose up`.
- Deadline: final push on 23 December 2026 at 23:00 Dhaka, before the Thursday morning deadline.
