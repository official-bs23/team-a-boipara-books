# Unit of Work Plan

Scope: split the 31 stories between four people who build at the same time in one repository. The units are modules of one application, not separate services.

## Design questions

Please answer every question by putting a letter after its [Answer]: tag. The recommended option is pre-filled; confirm or change it.

## Question 1
How should stories be grouped into units?

A) Four units by business area and by person: core (sign-in, employees, settings, reassignment, history, shared code; Sazzad), crm (customers, enquiries, follow-ups, report, notices; Sefat), hr (leave, attendance, roster, book fair routing; Mostafiz), web (screens and browser tests; Sharif)

B) By technical layer: database, API, screens, tests

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 2
In what order are the units built?

A) core first, as a runnable skeleton with sign-in and employees finished as the example to copy; then crm, hr and web side by side; core finishes the reassignment while they build

B) All units start at the same time

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 3
How do units rely on each other's unfinished work?

A) Through contracts fixed in the design: the API outline and the complete database schema are in the skeleton, the two reassignment calls exist from the start and are filled in later, and web works from the OpenAPI file

B) Each unit waits until the unit it needs is finished

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 4
Who owns the database schema and migrations?

A) core writes the whole schema in the first migration; a later change is a new migration agreed with Sazzad, so two people never edit the same migration

B) Each unit adds its own tables

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 5
How is work merged?

A) One branch and small typed commits per member under their own account, a pull request into main with lint and tests passing, reviewed by Sazzad, merged without squashing

B) Everyone pushes to main

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Question 6
How is the code organised?

A) One repository with `api/src/{module}/`, `web/src/features/{area}/` and `e2e/tests/`; each unit changes only its own folders, and shared code only through core

B) One repository per unit

X) Other (please describe after [Answer]: tag below)

[Answer]: A

## Execution checklist

- [ ] Write `unit-of-work.md`: unit definitions, owners, folders and code organisation
- [ ] Write `unit-of-work-dependency.md`: dependency matrix and contracts between units
- [ ] Write `unit-of-work-story-map.md`: every story mapped to a unit
- [ ] Check that every story has one unit and that unit boundaries match the design
- [ ] Write one code generation plan per unit in `aidlc-docs/construction/plans/`
