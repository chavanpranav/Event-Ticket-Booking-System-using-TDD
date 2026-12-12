# Module 7: booking management

Implements the assessment's protected `GET /api/bookings/me` and `POST /api/bookings/:id/cancel` endpoints. This is the backend module; the frontend remains the existing project shell.

## Private booking history

```text
GET /api/bookings/me
Authorization: Bearer <token>
```

Returns HTTP 200 with `{ "bookings": [...] }`, containing only records whose `userId` matches the authenticated user. Confirmed and cancelled bookings are included, sorted by `bookedAt` descending and then `_id` descending. Users with no bookings receive `{ "bookings": [] }`.

The authenticated identity comes from the verified token and current user record. Query parameters cannot select another user's history. Admins receive their own history, not everyone else's. Stored booking fields are returned without populating user records or exposing credentials; historical event references remain available even if an event has been deleted.

## Cancellation

```text
POST /api/bookings/:id/cancel
Authorization: Bearer <token>
```

No request body is needed. Supplied body values are ignored: ownership, event, ticket quantity, price and status come from the stored booking. Only the owner may cancel, including when the requester is an admin.

A successful request returns HTTP 200 with `{ "booking": { ... } }` and status `cancelled`. The existing ticket quantity, total price, booking time and references are preserved. Exactly the stored ticket quantity is returned to the event's available seats.

| Status | Meaning |
| --- | --- |
| 400 | Malformed booking ID |
| 401 | Missing or invalid authentication |
| 403 | Booking belongs to another user; admins do not bypass ownership |
| 404 | Booking does not exist |
| 409 | Already cancelled, event has started, event is missing, or seat restoration would overflow |
| 500 | Unexpected database failure; internal details are not returned |
| 503 | Cancellation attempted on standalone MongoDB without transaction support |

## Atomicity and consistency

Cancellation runs in a MongoDB transaction with snapshot reads and majority write concern. It checks ownership, conditionally changes a confirmed booking to cancelled, and increments seats only while the referenced event is still upcoming and the resulting count remains within the safe integer range. Both writes commit together or both roll back.

If the event has started, no longer exists, cannot accept the restored count, or its update fails, the booking remains confirmed. Repeated cancellation returns a conflict without restoring seats again. Concurrent attempts contend on the same booking; transaction retries recheck its current state, allowing only one cancellation to succeed.

The transaction uses the stored booking quantity rather than client input. It never recalculates the historical total using the current event price. No automatic repairs, event creation, payment refunds or additional endpoints are introduced.

As in M6, cancellation requires a replica set or supported sharded cluster. See [the M6 local setup](module-6.md). The standalone service and existing local `.env` are unchanged. The isolated test replica is stopped after verification, while its database directory remains available for subsequent starts.

## TDD record and test report

Exactly ten focused tests were written first. Red produced ten failures because both routes were absent. Green implemented the routes and transactional service methods. Refactor shares booking HTTP error handling and transaction options between M6 and M7.

The ten cases cover:

1. Private, newest-first history with confirmed/cancelled records and an empty history.
2. Authentication on both endpoints.
3. Successful cancellation using stored quantities while preserving the price snapshot.
4. Ownership restrictions for other users and admins.
5. Rejection after the event starts without partial changes.
6. Sequential double-cancellation protection.
7. Concurrent cancellation restoring seats exactly once.
8. Transaction rollback when seat restoration fails.
9. Missing events and seat-count overflow leaving the booking unchanged.
10. Malformed/missing booking IDs without modifying records.

Verification on 2026-12-12:

- `npm test`: 19 unit/frontend tests pass.
- `npm run test:integration`: 51 integration tests pass against real MongoDB 8.3 on the isolated replica set.
- Total: **70 passing tests**, including the ten new M7 cases and all existing regressions.

The former 2-3 random-regression-test restriction is no longer active. Full relevant suites were run for this change. To reproduce:

```powershell
$env:TEST_MONGODB_URI='mongodb://127.0.0.1:27018/event_ticket_booking_test?replicaSet=eventTicketsRs'
npm test
npm run test:integration
```

For only the new cases, append `-- --runTestsByPath backend/tests/integration/bookingManagement.test.js` to the integration command. Tests use uniquely named collections and clean up only their own data.

## AI usage

OpenAI Codex checked endpoint paths against the assessment, wrote tests before implementation, implemented ownership checks and transactional cancellation, extracted shared error handling, and ran regression verification. Red, Green and Refactor commits include AI co-authorship. Preserve the complete conversation export for submission.
