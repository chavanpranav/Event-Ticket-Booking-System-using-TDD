# Module 6: ticket booking

Implements only the assessment's `POST /api/events/:id/book` and `POST /api/events/:id/add-seats` endpoints. Booking history, cancellation, frontend booking and other future endpoints are not implemented here.

## Booking model

The model follows the supplied schema: `_id`, `userId` (User reference), `eventId` (Event reference), `tickets`, `totalPrice`, `bookedAt` and `status`. Tickets must be positive safe integers. The total must be finite and nonnegative. New bookings have status `confirmed`; the schema recognizes `cancelled` for the later cancellation module. IDs, time, status and total are assigned by the server.

## Book tickets

```text
POST /api/events/:id/book
Authorization: Bearer <token>
Content-Type: application/json

{ "tickets": 2 }
```

Any authenticated user, including an admin, can book. The body must contain only `tickets`, a positive JSON integer within JavaScript's safe integer range. Strings, zero, negative values, fractional quantities and extra fields are rejected with 400. Invalid IDs return 400, missing events return 404, already-started events and insufficient seats return 409.

A successful request returns 201 with `{ "booking": { ... } }`. A MongoDB transaction combines a conditional seat decrement with booking creation. The write checks that the event is still upcoming and has enough seats. The transaction rolls back if storing the booking fails; concurrent write conflicts are retried by the transaction helper. No response is sent until the transaction commits.

The total uses the current ticket price read within that transaction. Decimal arithmetic avoids intermediate binary multiplication artifacts (for example, `0.1 * 3` is stored as `0.3`). The result is stored as a MongoDB Number to remain consistent with the existing schema; totals above the supported safe-number range are rejected and rolled back. Changing the event price later does not change earlier booking totals. This is a booking operation, not a payment endpoint.

## Add seats

```text
POST /api/events/:id/add-seats
Authorization: Bearer <admin-token>
Content-Type: application/json

{ "seats": 50 }
```

Requires an authenticated admin; regular users receive 403. Accepts only a positive safe integer `seats` field. The atomic `$inc` preserves concurrent additions and prevents exceeding the safe integer range. Returns 200 with `{ "event": { ... } }`, 400 for malformed input/IDs, 404 for missing events or 409 for overflow. This endpoint adds to the existing count rather than replacing it. The assessment imposes no date restriction on admin seat additions.

Both endpoints return 401 without authentication. Unexpected errors use the existing sanitized 500 handler. If booking is attempted on standalone MongoDB, the endpoint returns 503 with a replica-set configuration message rather than performing non-atomic writes.

## MongoDB setup for M6

Booking writes span the Events and Bookings collections, so use a transaction-capable MongoDB deployment: a replica set or supported sharded cluster, such as MongoDB Atlas. A standalone server on port 27017 cannot run these transactions. The existing service, its data and local `.env` have not been modified.

For local development, create a separate persistent single-node replica set on port 27018. From the repository root in PowerShell, run in a dedicated terminal (keep it open):

```powershell
New-Item -ItemType Directory -Force .mongodb/replica
mongod --dbpath .mongodb/replica --port 27018 --replSet eventTicketsRs --bind_ip 127.0.0.1
```

In another terminal, initialize it **only on the first run**:

```powershell
mongosh 'mongodb://127.0.0.1:27018/admin?directConnection=true' --eval 'rs.initiate({_id:"eventTicketsRs",members:[{_id:0,host:"127.0.0.1:27018"}]})'
```

Wait until `db.hello().isWritablePrimary` returns true. For application startup, set this value in `backend/.env`, or use the terminal environment:

```powershell
$env:MONGODB_URI='mongodb://127.0.0.1:27018/event_ticket_booking?replicaSet=eventTicketsRs'
npm run dev:backend
```

This is a separate database; existing data on port 27017 is not automatically migrated. A single-node replica set is a development setup, not a highly available production deployment. Database files are ignored by Git under `.mongodb/` and remain on disk when the process stops. Subsequent starts reuse the same directory and do not need `rs.initiate()` again.

For tests, use a dedicated database:

```powershell
$env:TEST_MONGODB_URI='mongodb://127.0.0.1:27018/event_ticket_booking_test?replicaSet=eventTicketsRs'
npm run test:integration -- --runTestsByPath backend/tests/integration/bookings.test.js
```

The M6 tests explicitly reject standalone deployments. Test collections have unique names and are cleaned up without dropping the database.

## TDD and test report

Ten focused tests were written first. Red failed because the Booking model did not exist. Green added the model, transactional booking, positive quantity validation, decimal totals and atomic admin seat increments. Refactor extracts a booking service from HTTP handling and scopes authentication to the two matching routes.

The ten tests cover successful booking/current-price snapshot, invalid quantities/model validation, past events, insufficient seats, concurrent last-seat requests, rollback on booking-write failure, authentication/admin restrictions, concurrent seat additions, invalid additions/overflow, and invalid/missing event IDs.

Under the temporary development rule in effect during M6, only three randomly selected related existing tests were run. The user subsequently withdrew that restriction; future work should run relevant regression suites as needed. The historical selection was:

1. `updates supplied fields while preserving the remaining event data`
2. `requires authentication on all event mutations`
3. `authenticates persisted users and restricts admin access`

To repeat those three cases:

```powershell
npm run test:integration -- --runTestsByPath backend/tests/integration/events.test.js backend/tests/integration/auth.test.js --testNamePattern 'updates supplied fields while preserving the remaining event data|requires authentication on all event mutations|authenticates persisted users and restricts admin access'
```

Verification on 2026-12-12: **10 M6 tests and 3 selected regression tests passed** against real MongoDB 8.3 on the isolated replica set. The other existing tests were not rerun. There are 60 test cases in the repository now; this module's verification is not a claim that the full 60-case suite was executed.

## AI usage and references

OpenAI Codex wrote tests before implementation, implemented transactions and seat updates, configured an isolated test replica set, extracted the service, randomly selected regression cases, and documented the results. All TDD commits include AI co-authorship. Preserve the complete conversation export for assessment submission.

References: [Mongoose transactions](https://mongoosejs.com/docs/transactions.html), [MongoDB transaction requirements](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/).
