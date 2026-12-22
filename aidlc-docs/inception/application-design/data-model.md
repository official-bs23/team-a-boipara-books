# Data model

BMAD agent: Architect

PostgreSQL 17, 13 tables. Ids are UUID version 7. Times are `timestamptz` in UTC. Business dates are `date` in Dhaka time. Money is `integer` whole taka. Text is saved in Unicode NFC. The brief's nine main tables are all kept; `refresh_tokens`, `settings`, `contacts` and `audit_events` are added for the reasons in the SRS.

```mermaid
erDiagram
    employees ||--o{ refresh_tokens : "signs in with"
    employees ||--o{ enquiries : "owns"
    employees ||--o{ follow_ups : "is due to do"
    employees ||--o{ leave_requests : "asks for"
    employees ||--o{ attendance : "checks in"
    employees ||--o{ roster_entries : "works"
    employees ||--o{ notifications : "receives"
    employees ||--o{ enquiry_owner_history : "held or took over"
    employees ||--o{ audit_events : "made the change"
    employees ||--o{ contacts : "logged"
    customers ||--o{ enquiries : "asks"
    customers ||--o{ contacts : "is contacted"
    enquiries ||--o{ follow_ups : "has"
    enquiries ||--o{ enquiry_owner_history : "was held by"

    employees {
        uuid id PK
        text name
        text department
        text role "owner, manager, salesperson, staff"
        text email UK
        text password_hash
        boolean trained_for_schools
        integer yearly_leave_days
        boolean active
        timestamptz created_at
    }
    refresh_tokens {
        uuid id PK
        uuid employee_id FK
        uuid family_id
        text token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
    }
    settings {
        text key PK
        integer value
        timestamptz updated_at
    }
    customers {
        uuid id PK
        text name
        text type "school, shop, person"
        text phone
        text email
        text address
        text contact_person
        timestamptz created_at
    }
    contacts {
        uuid id PK
        uuid customer_id FK
        text kind "call, visit, email, book_fair"
        text note
        uuid by_id FK
        timestamptz at
    }
    enquiries {
        uuid id PK
        uuid customer_id FK
        text title
        integer estimated_value
        text source "shop, phone, online, book_fair"
        text stage "new, quotation, won, lost"
        uuid owner_id FK
        boolean waiting
        text lost_reason
        text lost_note
        timestamptz closed_at
        uuid created_by FK
        timestamptz created_at
    }
    enquiry_owner_history {
        uuid id PK
        uuid enquiry_id FK
        uuid from_owner_id FK
        uuid to_owner_id FK
        text reason
        uuid actor_id FK
        timestamptz at
    }
    follow_ups {
        uuid id PK
        uuid enquiry_id FK
        uuid owner_id FK
        date due_on
        text status "pending, done, moved, closed"
        text outcome
        timestamptz completed_at
        timestamptz created_at
    }
    leave_requests {
        uuid id PK
        uuid employee_id FK
        date start_on
        date end_on
        integer days
        integer days_taken
        text reason
        text status "pending, approved, refused, cancelled"
        uuid decided_by FK
        timestamptz decided_at
        text note
        timestamptz created_at
    }
    attendance {
        uuid id PK
        uuid employee_id FK
        date work_date
        timestamptz check_in_at
        timestamptz check_out_at
    }
    roster_entries {
        uuid id PK
        uuid employee_id FK
        date work_date
        timestamptz starts_at
        timestamptz ends_at
        text place "shop, book_fair_stall"
        uuid created_by FK
    }
    notifications {
        uuid id PK
        uuid recipient_id FK
        text kind
        jsonb payload
        timestamptz read_at
        timestamptz created_at
    }
    audit_events {
        uuid id PK
        uuid actor_id FK
        text entity
        uuid entity_id
        text action
        jsonb before
        jsonb after
        timestamptz at
    }
```

Text alternative: an employee owns enquiries and follow-ups, asks for leave, has attendance and roster rows, receives notices and signs in with refresh tokens. A customer has enquiries and contacts. An enquiry has follow-ups and a history of owners. Every key change points to the employee who made it. `settings` stands alone.

## Rules the database itself keeps

| Rule | How | Requirement |
|---|---|---|
| An open enquiry has an owner or is waiting, never both or neither | Check: when `stage` is new or quotation, `waiting = (owner_id is null)`; when won or lost, `waiting = false` | FR-3.1, SRS-F08 |
| One pending follow-up per enquiry | Partial unique index on `follow_ups(enquiry_id)` where `status = 'pending'` | SRS-F08 |
| A lost enquiry has a reason, and a note when the reason is other | Check on `stage`, `lost_reason`, `lost_note` | FR-2.4 |
| A closed enquiry has `closed_at`, an open one does not | Check on `stage`, `closed_at` | SRS-F06 |
| No person in two shifts at once | Exclusion constraint on `employee_id` and `tstzrange(starts_at, ends_at)`, which leaves out the end time (`btree_gist`) | FR-8.3, D-8 |
| No overlapping leave for one person | Exclusion constraint on `employee_id` and `daterange(start_on, end_on, '[]')` for pending and approved requests | FR-6.2 |
| One check-in per person per day | Unique (`employee_id`, `work_date`) | FR-7.1 |
| One account per email, whatever its case | Unique index on `lower(email)` | SRS-F13 |
| Only a salesperson is trained for schools | Check on `role`, `trained_for_schools` | FR-5.1 |
| Fixed lists hold only known values; amounts and days are not negative; a check-out is not before its check-in | Checks on each column | SRS-F01 to F19 |
| History cannot be changed | Triggers refuse UPDATE and DELETE on `enquiry_owner_history` and `audit_events` | SRS-F25, SRS-F27 |

The leave balance and "no shift on a leave day" need more than one row or table, so the services check them inside a transaction that first locks the employee's row.

An enquiry lost while waiting has no owner; it shows in the report's Unowned row (FR-4.1).

## Indexes for the lists

`enquiries(owner_id, stage)`, `enquiries(customer_id)`, `enquiries(closed_at)`, `enquiries(created_at) where waiting`, `follow_ups(due_on) where status = 'pending'`, `customers(type)`, `leave_requests(employee_id, status)`, `attendance(work_date)`, `roster_entries(work_date)`, `notifications(recipient_id, created_at)`, `enquiry_owner_history(enquiry_id, at)`, `contacts(customer_id, at)`.
