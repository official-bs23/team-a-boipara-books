# Web code summary

The web unit provides the role-based Boipara Books screens using React, React Router and the shared API client. The Employees page and shared components establish the patterns used throughout the application.

| Area | Code | What it covers |
|---|---|---|
| Sign-in and navigation | `web/src/app/`, `web/src/features/sign-in/` | Session, role-specific menu, access messages and English/Bangla language switch |
| CRM | `web/src/features/customers/`, `web/src/features/enquiries/` | Customers, enquiries, follow-ups, history, late and unowned orders |
| Monthly report | `web/src/features/reports/` | Month selection, sales charts, role-filtered results and print view |
| Leave | `web/src/features/leave/` | Requests, approval and refusal dialogs, reassignment results, cancellation confirmation and printable letters |
| Attendance and roster | `web/src/features/attendance/`, `web/src/features/roster/` | Check-in, check-out, attendance records and weekly shifts |
| Today and notices | `web/src/features/today/`, `web/src/features/notices/` | Role-specific summaries, check-in status, the bell with the unread count and the 5 newest notices, the notice list, and mark one or all read |
| Shared interface | `web/src/ui/`, `web/src/lib/`, `web/src/styles/` | Responsive tables, dialogs, labels, Dhaka date formatting and print styles |

The owner has no personal Leave page or leave request button. The New enquiry salesperson field is limited to managers and the owner and is hidden for book fair enquiries. The API remains responsible for access control and business rules.

Web component tests are in `web/src/**/*.test.tsx`; browser tests are in `e2e/tests/`. The browser suite uses demo APIs with in-memory databases and fixed Dhaka clocks for Tuesday, Thursday and Sunday. It covers the school-order reassignment, waiting-order check-in, book fair, enquiry and follow-up flows, access, the sales chart, an accessibility audit, Bangla printing, phone layout and keyboard navigation. Screenshots made with the demo data are in `docs/screenshots/web/`.

Run `make install` once, then `make lint` and `make test`. The web coverage threshold is 65% for statements, branches, functions and lines.
