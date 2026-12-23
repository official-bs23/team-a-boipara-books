# Performance Test Instructions

BMAD agent: Dev

One shop with about ten people uses the system, and the brief sets no response time. No load test is part of the build. The design keeps requests small:

- Every list is paged, with at most 100 rows.
- The filters used most, such as owner, stage and date, have an index.
- Transactions lock only the rows they change, always in the same order.

To measure, start the system with `docker compose up --build`, sign in for a token and run a tool such as autocannon against `GET /api/v1/enquiries` and `GET /api/v1/reports/enquiries?month=2026-12`. Look at the 95th percentile of the response time and at the error rate.
