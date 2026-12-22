# Application Design Plan

Scope: a NestJS API (`api/`) serving `/api/v1`, a React web app (`web/`) and Playwright browser tests (`e2e/`). Inputs: `requirements.md`, `srs.md`, `stories.md`, `execution-plan.md`.

## Design questions

Please answer every question by putting a letter after its [Answer]: tag. The recommended option is pre-filled; confirm or change it.

## Question 1
How should API components be grouped?

A) One NestJS module per business capability, as listed in the SRS: auth, employees, customers, enquiries, reports, notifications, leave, attendance, roster, reassignment, audit, plus common (clock, working days, money, errors, paging, logging) and the database

B) Layered folders (controllers, services, repositories) across the whole app

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 2
How should business rules be separated from the framework?

A) Pure functions with no NestJS or database imports for the rules (stage flow, working days, late rule, choosing a colleague, eligibility, leave balance, report month); services load data, call them and save in one transaction

B) Rules inside the services, next to the database calls

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 3
How do leave and attendance start a reassignment?

A) They call the reassignment service directly, passing their own open transaction: `onLeaveApproved(tx, leave)` and `onCheckIn(tx, attendance)`. A failure rolls back everything, and the code reads in the order it happens

B) Domain events with listeners

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 4
How is "own records only" enforced?

A) Repository methods take the signed-in user's id and role and add the owner filter to every query; a missing row answers 404. Role guards on each route answer 403

B) PostgreSQL row-level security policies

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 5
How are roster overlaps and history protected in the database?

A) An exclusion constraint (`btree_gist`) refuses overlapping shifts, and triggers refuse changes to `enquiry_owner_history` and `audit_events`, so a bug in the code cannot break these rules

B) Checks in the code only

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 6
Where does the browser keep the sign-in?

A) The access token (15 minutes) in memory only; the refresh token in an `httpOnly`, `SameSite=Strict` cookie that scripts cannot read

B) Both tokens in local storage

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 7
How do in-app notices reach the screen?

A) The bell asks for the unread count every 30 seconds and after each action. This is enough for one shop and needs no extra server parts

B) Live push over WebSocket

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 8
How should the screens look?

A) One small design system made for the shop: warm paper background, deep green as the main colour, one accent for things that need action, Noto Sans and Noto Sans Bengali, tables that turn into cards on a phone. Plain CSS with design tokens and shared components (button, field, table, badge, dialog, empty state)

B) A ready-made UI library with its default theme

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 9
What does each role see first after sign-in?

A) A "Today" page for that role. Salesperson: check-in button, follow-ups due and late. Manager: leave to approve, late follow-ups, unowned orders, who is at work. Owner: unowned orders and this month's results. Staff: check-in button, this week's shifts, leave balance

B) The same menu page for everyone

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 10
How do the browser tests start the app?

A) Playwright starts the API with an in-process PGlite database (migrated, seeded, clock fixed by configuration) and the built web app; no Docker or database server

B) Browser tests run against docker compose

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Execution checklist

- [ ] Write `components.md`: each component's purpose, responsibilities and interfaces
- [ ] Write `component-methods.md`: method signatures with inputs and outputs
- [ ] Write `services.md`: service definitions, transactions and orchestration
- [ ] Write `component-dependency.md`: dependency matrix, communication and data flow
- [ ] Write `architecture.md`: back end and front end diagram, and the request-flow sequence diagram for leave approval
- [ ] Write `data-model.md`: ERD of every table, key and link, with constraints
- [ ] Write the screen list per role and the design tokens
- [ ] Write `application-design.md` consolidating the above
- [ ] Put a `BMAD agent:` line on every design document
- [ ] Validate the Mermaid diagrams by rendering them, and check the design against the SRS and stories
