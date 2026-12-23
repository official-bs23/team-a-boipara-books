# Architecture

BMAD agent: Architect

Boipara Books has three parts. Staff open the **web app** (React) in a browser on the shop PC or a phone. The web app calls the **API** (NestJS) under `/api/v1`. The API keeps all data in **PostgreSQL**. There are no queues, scheduled jobs or outside services: the two events that move orders, a leave approval and a check-in, are ordinary requests that finish in one database transaction.

## Back end and front end

```mermaid
flowchart LR
    User["Browser: owner, manager, salesperson, staff"]
    E2E["Playwright browser tests"]

    subgraph WEB["web (React, served by nginx)"]
        direction TB
        Today["Today page per role"]
        CrmUi["Customers, enquiries, follow-ups, report"]
        HrUi["Leave, attendance, roster, employees"]
        Bell["Notice bell"]
        Client["Typed API client and sign-in state"]
    end

    subgraph API["api (NestJS)"]
        direction TB
        Guard["Sign-in guard, role guard, caller context"]
        Core["auth, employees, settings"]
        Crm["customers, enquiries, reports"]
        Hr["leave, attendance, roster"]
        Move["reassignment: presence, choosing, ownership"]
        Notes["notifications"]
        Audit["audit history"]
    end

    DB[("PostgreSQL 17")]

    User --> Today
    User --> CrmUi
    User --> HrUi
    User --> Bell
    E2E -->|"drives a real browser"| Today
    Today --> Client
    CrmUi --> Client
    HrUi --> Client
    Bell --> Client
    Client -->|"JSON over HTTP, bearer token, /api/v1"| Guard
    Guard --> Core
    Guard --> Crm
    Guard --> Hr
    Guard --> Notes
    Hr -->|"leave approved, check-in: same transaction"| Move
    Crm -->|"owner changes"| Move
    Move --> Notes
    Move --> Audit
    Core --> Audit
    Crm --> Audit
    Hr --> Audit
    Core -->|"SQL"| DB
    Crm -->|"SQL, own records only"| DB
    Hr -->|"SQL, own records only"| DB
    Move -->|"SQL, row locks"| DB
    Notes -->|"SQL"| DB
    Audit -->|"SQL, append-only"| DB
```

Text alternative: the browser shows a Today page per role, the CRM screens, the HR screens and a notice bell. All of them call the API through one typed client. Every request passes the sign-in guard and role guard, which build the caller context, before it reaches a module. The leave and attendance modules call the reassignment module inside their own transaction; the enquiries module calls it for every change of owner. The reassignment module writes notices and history. All modules store data in PostgreSQL.

## Request flow: a leave approval moves the January school order

```mermaid
sequenceDiagram
    actor M as Manager
    participant W as Web app
    participant L as LeaveService
    participant R as ReassignmentService
    participant DB as PostgreSQL
    participant N as NotificationsService
    actor C as Colleague

    M->>W: Click Approve on the leave request
    W->>L: POST /api/v1/leave-requests/{id}/approve
    L->>DB: BEGIN
    L->>DB: Lock salespeople, then the request. Check approver and balance
    L->>DB: Set approved, remove shifts on the leave days
    L->>R: onLeaveApproved(tx, leave)
    R->>DB: Lock the open enquiries
    R->>DB: Read who is checked in, on leave, trained, and open counts
    loop each open enquiry, oldest follow-up first
        R->>R: pickColleague(candidates, customer, cap)
        alt a colleague is eligible
            R->>DB: Set owner, close old follow-up, add one due next working day
            R->>DB: Add owner history
            R->>N: notify(tx, colleague, order_moved)
            N->>DB: Insert notice
        else every eligible colleague is at the cap
            R->>DB: Same steps with the manager as owner
        else nobody eligible is checked in
            R->>DB: Set waiting, owner empty, add owner history
        end
    end
    R->>N: notify(tx, shop owner, orders_waiting) if any wait
    R-->>L: moved, waiting
    L->>N: notify(tx, requester, leave_decided)
    L->>DB: Add audit rows, COMMIT
    L-->>W: 200 with moved, waiting and removed shifts
    W-->>M: Show what moved, to whom, and what waits
    C->>W: Bell shows 1 unread notice
```

Text alternative: the manager clicks Approve; the web app posts the approval; the leave service opens a transaction, locks the salespeople and the request, checks it, approves it and removes the shifts on those days; the reassignment service locks the open enquiries (the salespeople are already locked), then moves each enquiry to the chosen colleague, to the manager when all are at the cap, or marks it waiting; follow-ups, history and notices are written in the same transaction; after the commit the web app shows the result and the colleague's bell shows the notice. If any step fails, the whole transaction is rolled back and the leave stays pending.

## How the parts talk

| From | To | How |
|---|---|---|
| Browser | Web app | Static files from nginx (Docker) or Vite preview (tests) |
| Web app | API | JSON over HTTP at `/api/v1`; access token in memory; refresh token in an `httpOnly` cookie; one refresh attempt on 401; nginx or the Vite proxy forwards `/api/` |
| Notice bell | API | Asks for the unread count every 30 seconds and after each action |
| Controllers | Services | In-process calls with the caller context (id, role) |
| Leave, attendance | Reassignment | In-process call with the open transaction |
| Services | PostgreSQL | Drizzle ORM; one transaction per change, with its history and notices |
| Playwright | Web app and API | Starts the API (PGlite, seeded, fixed clock) and the built web app |

## Deployment

`docker compose up` starts three containers with no `.env` needed (every setting has a default):

| Service | Image | Port | Notes |
|---|---|---|---|
| db | postgres:17-alpine | internal | Health check `pg_isready` |
| api | built from `api/Dockerfile` | 3000 | Waits for a healthy db; runs migrations and seed data, then serves; health check `GET /api/v1/health` |
| web | built from `web/Dockerfile` (nginx) | 8080 | Waits for a healthy api; forwards `/api/` to the api |

Tests need no Docker: API and browser tests run PostgreSQL inside the Node process with PGlite. PGlite carries a newer PostgreSQL version than the container, so the schema uses only features that both have, and the compose run is checked before hand-in.
