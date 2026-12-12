# Module 4: event management

Implements the Event model and admin-only create, update and delete APIs. Listing, searching, booking, seat-addition endpoints and frontend event management are outside this module.

## Model and validation

The schema follows the supplied diagram: MongoDB `_id`, unique `eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPrice` and `availableSeats`.

All seven supplied fields are required on creation. Text fields must be nonempty strings and are trimmed. Event codes are case-sensitive after trimming. Categories are free text because the assessment gives examples rather than an exhaustive enum. Dates must be valid ISO date-time strings including seconds and a timezone (`Z` or an offset); responses use UTC. Past dates are permitted for event management; the assessment's restriction on booking past events belongs to the booking module.

Ticket prices must be finite nonnegative JSON numbers. Available seats must be nonnegative safe integers. Free and sold-out events are allowed. Unknown fields, MongoDB update operators, arrays, null bodies and empty updates are rejected. Domain validation also exists on the Mongoose schema. The database unique index enforces event-code uniqueness even for concurrent writes, and startup waits for that index before accepting traffic.

## APIs

All endpoints require `Authorization: Bearer <token>` for a persisted user whose current role is `admin`. Public registration continues to create regular users only; this module does not expose an admin-provisioning endpoint.

### POST /api/events

```json
{
  "eventCode": "EVT-001",
  "name": "Live Music",
  "venue": "City Hall",
  "category": "concert",
  "dateTime": "2035-06-01T18:00:00.000Z",
  "ticketPrice": 25,
  "availableSeats": 100
}
```

Returns `201` with `{ "event": { ... } }`, including the generated `_id` and all event fields.

### PUT /api/events/:id

Accepts one or more of the same seven fields. For this API, PUT updates supplied fields and preserves omitted fields. A successful response is `200` with `{ "event": { ... } }`. Updates use an explicit `$set`, run schema validators and do not upsert. Invalid updates or conflicting codes leave the stored event unchanged.

### DELETE /api/events/:id

Returns `204` with no response body after deleting the event. Deleting a missing event returns `404`. Booking-related deletion rules will be addressed when that module is requested.

| Status | Meaning |
| --- | --- |
| 400 | Invalid event data or malformed event ID |
| 401 | Missing or invalid authentication |
| 403 | Authenticated user is not an admin |
| 404 | Event does not exist |
| 409 | Event code already exists |
| 500 | Unexpected server/database failure; internal details are not returned |

## TDD and test report

Ten focused tests were added first. Red failed because the Event model did not exist. Green introduced the model, admin-protected router and index initialization. Refactor extracted input validation and replaced deprecated Mongoose APIs without changing behavior.

The tests cover successful creation, invalid creation/model validation, concurrent duplicate creation, missing authentication, regular-user denial, partial updates, duplicate-code updates, invalid updates/operator injection, deletion, and invalid/missing identifiers. Permissions are checked for all three endpoints. Tests use uniquely named collections in a real test database and remove only those collections afterward.

Verification on 2026-12-12:

- `npm test`: 19 unit/frontend tests pass.
- `npm run test:integration`: 21 tests pass against real local MongoDB.
- Total: 40 passing tests, including exactly 10 new event-management cases.

Set `TEST_MONGODB_URI` to a dedicated database before the integration command. The complete suite remains intentionally focused, not exhaustive validation of every input combination.

## AI usage

OpenAI Codex wrote the tests before implementation, implemented the model and endpoints, extracted validation, and ran regression checks. All three TDD commits include AI co-authorship. Include the complete conversation in the final assessment history export.
