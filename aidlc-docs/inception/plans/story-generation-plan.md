# Story Generation Plan

Project: Boipara Books (project-1). Inputs: `requirements.md`, `brd.md`, `prd.md`, `srs.md`.

## Breakdown approaches considered

| Approach | Benefit | Trade-off |
|---|---|---|
| User journey-based | Follows each role's day (sell, follow up, leave, check in) | The cross-module rules get split across journeys |
| Feature-based | Maps cleanly to modules and endpoints | Can lose the user's point of view |
| Persona-based | Clear ownership per user type | Shared features split across groups |
| Domain-based | Matches CRM, HR and the joint rules | Less visible link to the brief's 12 requirements |
| Epic-based (hierarchical) | Epics follow the brief's three groups (CRM, HR, together) plus a platform epic; stories stay small | Needs a cross-cutting platform epic |

**Recommended:** epic-based, with epics for CRM, HR, the joint rules and the platform, and stories written from each persona's point of view (Question 1).

## Planning questions

Please answer every question by putting a letter after its [Answer]: tag. The recommended option is pre-filled; confirm or change it.

## Question 1
How should stories be organised?

A) Epic-based: Epic A customers and enquiries (brief 1, 2), Epic B follow-ups and the report (3, 4), Epic C people and sign-in (5), Epic D leave (6), Epic E attendance and roster (7, 8), Epic F orders never left behind (9, 10, 11, 12), Epic G platform (errors, access, lists, Bangla, notices, history); stories inside written per persona

B) Persona-based: one group per persona

C) Feature-based: one group per API module

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 2
Which personas should be described?

A) Four primary personas, one per role (owner, manager, salesperson, staff), plus one secondary persona: the school's head of purchases, who never signs in but waits for the call back

B) Only the four roles

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 3
How big should a story be?

A) Small and testable: one user goal each, typically 2 to 6 acceptance criteria, deliverable in under half a day

B) Large: one story per brief requirement

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 4
What format should acceptance criteria use?

A) Given / When / Then, each criterion with an ID (for example AC-F1.2) and a test name written as a plain sentence that the test will carry

B) Bullet-point checklist

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 5
How much edge-case coverage should the criteria have?

A) Every rule boundary gets its own criterion: the January story; school order skips an untrained colleague; fewest open orders and the tie-break; all colleagues at the cap; nobody checked in; a forgotten check-out yesterday; leave cancelled after the move; pending or refused leave never moves orders; follow-up due Thursday is late on Monday; weekend days in leave; leave over the balance; overlapping shifts; a shift that ends at 14:00; Dhaka midnight for the report month; another person's record; wrong role; missing fields

B) Happy path plus one failure case per story

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 6
How should stories be prioritised?

A) MoSCoW: Must for everything that serves a brief requirement or a common rule; Should for helpers such as the Bangla label switch and the missing check-out list; Could for conveniences such as extra sort fields (also the scope-cut order if time runs short)

B) No priorities; all stories equal

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 7
How should QA checkpoints be written?

A) One checkpoint per acceptance criterion, with a concrete passing value and a concrete failing value (for example "leave of 3 days with 3 left: accepted; 4 days: refused"), traced to the story and the test name

B) One checkpoint per story

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 8
Should stories carry traceability?

A) Yes: each story lists the brief requirement and the requirement IDs (FR-x, SRS-Fxx) it covers, the personas it serves, and the unit that builds it (core, crm, hr, web)

B) No traceability

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 9
Which stories need browser tests?

A) The demo flows and the access rules: the January story (leave approved, school order lands with a trained colleague, follow-up next working day); the book fair story; a salesperson records an enquiry and completes a follow-up; staff cannot reach CRM screens

B) Every story

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Execution checklist

- [x] Step 1: Write `personas.md` (BMAD agent: Analyst) with goals, frustrations, context, language and device for each persona
- [x] Step 2: Write `epics.md` (BMAD agent: PM) with epics A to G, each with goal, scope, brief requirement and requirement IDs
- [x] Step 3: Write `stories.md` (BMAD agent: PM) following INVEST: As a / I want / so that, priority, personas, unit, traceability, Given / When / Then criteria with IDs and test names
- [x] Step 4: Include edge-case criteria per Question 5 in every relevant story
- [x] Step 5: Map personas to stories (table in `personas.md`)
- [x] Step 6: Write `qa-checkpoints.md` (BMAD agent: Dev) with one checkpoint per criterion, passing and failing values, story and test name
- [x] Step 7: Add story and criterion IDs to the SRS traceability table; write the Excel copies
- [x] Step 8: Verify: at least 8 stories, every brief requirement covered, every criterion has a test name and a QA checkpoint, browser flows marked, no template lines left
