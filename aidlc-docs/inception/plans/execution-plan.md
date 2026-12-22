# Execution Plan

## Detailed Analysis Summary

### Change Impact Assessment
- **User-facing changes**: Yes. New web screens for four roles (owner, manager, salesperson, staff), in English and Bangla, backed by a new REST API.
- **Structural changes**: Yes. Three parts: a NestJS API with 12 modules (`api/`), a React web app (`web/`) and Playwright browser tests (`e2e/`).
- **Data model changes**: Yes. New PostgreSQL schema with 13 tables, an exclusion constraint for roster overlaps, append-only history triggers, migrations and seed data.
- **API changes**: Yes. New REST contracts under `/api/v1`, documented in OpenAPI and served by Swagger UI.
- **NFR impact**: Yes. Security baseline (application rules), reassignment in one transaction with row locks, Dhaka dates and working days, Bangla from saving to printing, screens for phone and keyboard.

### Risk Assessment
- **Risk Level**: High. The deadline is Thursday 24 December 2026 in the morning, four people build at the same time, and the reassignment rule crosses the CRM and HR modules.
- **How the risk is held**: core is built first with one finished example module; the two reassignment calls are fixed in the design; each unit stays in its own folders; `make lint` and `make test` run on every push.
- **Rollback Complexity**: Easy (greenfield; small commits)
- **Testing Complexity**: Complex (122 acceptance criteria, concurrency and rollback cases, time boundaries, property-based tests for pure functions, browser tests)

## Workflow Visualization

```mermaid
flowchart TD
    Start(["User Request"])

    subgraph INCEPTION["INCEPTION PHASE"]
        WD["Workspace Detection: COMPLETED"]
        RE["Reverse Engineering: SKIP"]
        RA["Requirements Analysis: COMPLETED"]
        US["User Stories: COMPLETED"]
        WP["Workflow Planning: COMPLETED"]
        AD["Application Design: EXECUTE"]
        UG["Units Generation: EXECUTE"]
    end

    subgraph CONSTRUCTION["CONSTRUCTION PHASE"]
        FD["Functional Design: SKIP"]
        NFRA["NFR Requirements: SKIP"]
        NFRD["NFR Design: SKIP"]
        ID["Infrastructure Design: SKIP"]
        CG["Code Generation, planning and generation: EXECUTE"]
        BT["Build and Test: EXECUTE"]
    end

    subgraph OPERATIONS["OPERATIONS PHASE"]
        OPS["Operations: PLACEHOLDER"]
    end

    Start --> WD
    WD --> RA
    RA --> US
    US --> WP
    WP --> AD
    AD --> UG
    UG --> CG
    CG --> BT
    BT --> End(["Complete"])

    style WD fill:#4CAF50,stroke:#1B5E20,color:#fff
    style RA fill:#4CAF50,stroke:#1B5E20,color:#fff
    style US fill:#4CAF50,stroke:#1B5E20,color:#fff
    style WP fill:#4CAF50,stroke:#1B5E20,color:#fff
    style AD fill:#FFA726,stroke:#E65100,color:#000
    style CG fill:#FFA726,stroke:#E65100,color:#000
    style BT fill:#FFA726,stroke:#E65100,color:#000
    style RE fill:#BDBDBD,stroke:#424242,color:#000
    style UG fill:#FFA726,stroke:#E65100,color:#000
    style FD fill:#BDBDBD,stroke:#424242,color:#000
    style NFRA fill:#BDBDBD,stroke:#424242,color:#000
    style NFRD fill:#BDBDBD,stroke:#424242,color:#000
    style ID fill:#BDBDBD,stroke:#424242,color:#000
```

Text alternative: Workspace Detection, Requirements Analysis and User Stories are completed; Workflow Planning is completed; Application Design, Units Generation, Code Generation, and Build and Test will run; Reverse Engineering, Functional Design, NFR Requirements, NFR Design and Infrastructure Design are skipped.

## Phases to Execute

### INCEPTION PHASE
- [x] Workspace Detection (COMPLETED)
- [x] Reverse Engineering (SKIPPED: greenfield)
- [x] Requirements Analysis (COMPLETED)
- [x] User Stories (COMPLETED)
- [x] Execution Plan (COMPLETED)
- [x] Application Design - EXECUTE (WRITTEN, waiting for approval)
  - **Rationale**: 12 API modules and the web screens need responsibilities, methods and dependencies; the module rules require the architecture, the request-flow sequence diagram and the ERD before code.
- [x] Units Generation - EXECUTE (WRITTEN, waiting for approval)
  - **Rationale**: Four people build at the same time. Units fix who owns which folder and story, and what each unit may expect from the others.

### CONSTRUCTION PHASE
- [x] Functional Design - SKIP
  - **Rationale**: The business rules are already specified to test level: SRS-F01 to SRS-F29, decisions D-1 to D-17, and 122 acceptance criteria with passing and failing values.
- [x] NFR Requirements - SKIP
  - **Rationale**: The stack and the NFRs are decided and recorded (NFR-1 to NFR-11, SRS-N01 to SRS-N12, security and access control).
- [x] NFR Design - SKIP
  - **Rationale**: NFR Requirements is skipped; Application Design places the patterns (transactions and row locks, append-only history, Dhaka clock, redacted logs).
- [x] Infrastructure Design - SKIP
  - **Rationale**: No cloud deployment. The docker compose run (db, api, web) comes from Code Generation, and the deployment plan is written in `aidlc-docs/operations/`.
- [ ] Code Generation - EXECUTE (ALWAYS), one plan per unit: core, then crm and hr side by side, with web alongside
  - **Rationale**: Implementation planning and code generation needed.
- [ ] Build and Test - EXECUTE (ALWAYS)
  - **Rationale**: Build, test and verification needed, including QA documents and UAT.

### OPERATIONS PHASE
- [ ] Operations - PLACEHOLDER
  - **Rationale**: The module rules ask for `deployment-plan.md`; nothing is deployed.

## Timeline (Dhaka time)
- **Tuesday 22 December**: design, units and code plans approved; core skeleton pushed; members start.
- **Wednesday 23 December**: units finished and merged; browser tests, QA documents, README, slides; check on a fresh clone; final push at 23:00.

If time runs short, "Should" stories are cut in the order given in `stories.md`.

## Success Criteria
- **Primary Goal**: A working CRM and HR system that meets the brief's 12 requirements and the module rules, and replays the January and book fair stories live.
- **Key Deliverables**: NestJS API with migrations and seed data; React screens; Playwright tests; OpenAPI at `docs/api/openapi.yaml` with Swagger UI; Postman collection and three environments; Dockerfile and `.dockerignore` per part; docker compose; CI; QA documents and UAT; deployment plan; slides; README; SUBMISSION.md.
- **Quality Gates**: all tests pass on a fresh clone with `make install` and `make test`, no `.env` and no Docker; API coverage 80% or more, web 65% or more; every linter at 0 errors and 0 warnings; complexity 15 or less; duplication under 5%; no high or critical vulnerabilities; no secrets in history; `docker compose up` works with no `.env`; OpenAPI in step with the code.
