# Test report

12 December 2026 · Windows · Node.js 24.15.0 · npm 11.12.1 · Jest 30.5.2 · MongoDB 8.3.2 replica set

All **83 tests passed** across **13 suites**. No failures, skipped tests or pending tasks. The frontend tests use jsdom and mocked API responses. Backend integration tests used a dedicated MongoDB test database.

| Run | Suites | Passed | Failed | Skipped | Jest time |
|---|---:|---:|---:|---:|---:|
| Backend unit | 5 | 18 | 0 | 0 | 4.564 s |
| Backend integration | 6 | 53 | 0 | 0 | 15.269 s |
| Frontend | 2 | 12 | 0 | 0 | 9.326 s |

The three runs executed concurrently. Times are reported separately by Jest. Test details below come from the JSON output of each run.

## Run again

From the repository root in Git Bash, with the local test replica set running on port 27018, run

~~~bash
export TEST_MONGODB_URI='mongodb://127.0.0.1:27018/event_ticket_booking_test?replicaSet=eventTicketsRs'
npm run test:all
~~~

From `backend/`, run `npm test` for unit tests or `npm run test:integration` with the test URI exported for database tests. From `frontend/`, run `npm test`. At the root, `npm test` runs backend unit and frontend tests only.

## Backend unit

### [backend/tests/unit/app.test.js](backend/tests/unit/app.test.js)

| Test | Result | Duration |
|---|---|---:|
| provides a JSON liveness endpoint | passed | 13 ms |

### [backend/tests/unit/authMiddleware.test.js](backend/tests/unit/authMiddleware.test.js)

| Test | Result | Duration |
|---|---|---:|
| JWT and role middleware requires an authorization header | passed | 56 ms |
| JWT and role middleware rejects a malformed bearer header | passed | 22 ms |
| JWT and role middleware rejects a token signed with a different key | passed | 13 ms |
| JWT and role middleware rejects an expired token | passed | 14 ms |
| JWT and role middleware rejects a signed token without an expiration | passed | 11 ms |
| JWT and role middleware rejects a signed token with an invalid user identifier | passed | 12 ms |
| JWT and role middleware rejects a token belonging to a deleted user | passed | 11 ms |
| JWT and role middleware allows a current admin and attaches only public user fields | passed | 13 ms |
| JWT and role middleware uses the database role instead of trusting admin claims in a token | passed | 22 ms |
| JWT and role middleware forwards database failures to the safe error handler | passed | 12 ms |

### [backend/tests/unit/database.test.js](backend/tests/unit/database.test.js)

| Test | Result | Duration |
|---|---|---:|
| reports a database connection failure without disclosing credentials | passed | 4 ms |

### [backend/tests/unit/environment.test.js](backend/tests/unit/environment.test.js)

| Test | Result | Duration |
|---|---|---:|
| environment configuration reads the MongoDB URI and defaults the HTTP port to 3000 | passed | 2 ms |
| environment configuration requires a MongoDB connection string | passed | 10 ms |
| environment configuration rejects a port that is not an integer | passed | 2 ms |

### [backend/tests/unit/server.test.js](backend/tests/unit/server.test.js)

| Test | Result | Duration |
|---|---|---:|
| server lifecycle connects before HTTP starts and shuts down both resources | passed | 68 ms |
| server lifecycle does not listen when the database connection fails | passed | 10 ms |
| server lifecycle disconnects MongoDB when the HTTP port is already in use | passed | 10 ms |

## Backend integration

### [backend/tests/integration/auth.test.js](backend/tests/integration/auth.test.js)

| Test | Result | Duration |
|---|---|---:|
| authentication and authorization registers a user with a bcrypt hash and excludes the password | passed | 1162 ms |
| authentication and authorization rejects malformed registration data | passed | 32 ms |
| authentication and authorization prevents case-insensitive duplicate registrations including concurrent requests | passed | 527 ms |
| authentication and authorization prevents public registration from granting admin privileges | passed | 551 ms |
| authentication and authorization logs in and issues a signed expiring token | passed | 986 ms |
| authentication and authorization returns the same error for wrong passwords and unknown users | passed | 946 ms |
| authentication and authorization rejects a malformed login body | passed | 35 ms |
| authentication and authorization rejects expired bearer tokens | passed | 28 ms |
| authentication and authorization authenticates persisted users and restricts admin access | passed | 984 ms |
| authentication and authorization refuses an insecure JWT secret | passed | 24 ms |

### [backend/tests/integration/bookingManagement.test.js](backend/tests/integration/bookingManagement.test.js)

| Test | Result | Duration |
|---|---|---:|
| private booking history and cancellation lists only the authenticated users bookings in newest-first order, including cancelled records | passed | 158 ms |
| private booking history and cancellation requires authentication for history and cancellation | passed | 62 ms |
| private booking history and cancellation cancels an owned future booking, restores its stored quantity and preserves its price snapshot | passed | 115 ms |
| private booking history and cancellation rejects cancellation by another user or an admin who does not own the booking | passed | 80 ms |
| private booking history and cancellation rejects cancellation once the event has started without changing either record | passed | 101 ms |
| private booking history and cancellation prevents a second cancellation from restoring seats again | passed | 101 ms |
| private booking history and cancellation allows exactly one concurrent cancellation and restores seats exactly once | passed | 115 ms |
| private booking history and cancellation rolls back the cancellation if restoring seats fails | passed | 81 ms |
| private booking history and cancellation preserves confirmed status when the event is missing or restoring seats would overflow | passed | 158 ms |
| private booking history and cancellation reports malformed and missing booking identifiers without modifying records | passed | 91 ms |

### [backend/tests/integration/bookings.test.js](backend/tests/integration/bookings.test.js)

| Test | Result | Duration |
|---|---|---:|
| ticket booking and seat additions another signed-in dashboard receives booking and cancellation notifications | passed | 185 ms |
| ticket booking and seat additions stores the authenticated user and current price snapshot, then reduces seats | passed | 97 ms |
| ticket booking and seat additions rejects nonpositive, fractional and nonnumeric ticket quantities without changes | passed | 92 ms |
| ticket booking and seat additions rejects booking a past event without changing seats | passed | 68 ms |
| ticket booking and seat additions rejects requests exceeding available seats without storing a booking | passed | 36 ms |
| ticket booking and seat additions prevents concurrent requests from overselling the last seats | passed | 93 ms |
| ticket booking and seat additions rolls back the seat deduction when booking persistence fails | passed | 56 ms |
| ticket booking and seat additions requires authentication and reserves seat addition for admins | passed | 53 ms |
| ticket booking and seat additions adds seats atomically for admins without losing concurrent increments | passed | 80 ms |
| ticket booking and seat additions rejects invalid seat additions and integer overflow | passed | 93 ms |
| ticket booking and seat additions reports malformed and missing event identifiers on both endpoints | passed | 106 ms |

### [backend/tests/integration/database.test.js](backend/tests/integration/database.test.js)

| Test | Result | Duration |
|---|---|---:|
| real MongoDB connection persists a record across disconnect and reconnect | passed | 171 ms |

### [backend/tests/integration/eventSearch.test.js](backend/tests/integration/eventSearch.test.js)

| Test | Result | Duration |
|---|---|---:|
| upcoming event search lists all upcoming events in date order for a regular user, including sold-out events | passed | 35 ms |
| upcoming event search requires authentication for both read endpoints | passed | 13 ms |
| upcoming event search matches name text case-insensitively with literal regex characters | passed | 13 ms |
| upcoming event search filters by a partial venue name | passed | 14 ms |
| upcoming event search matches category exactly and case-insensitively | passed | 14 ms |
| upcoming event search includes both date-range boundaries and supports whole UTC dates | passed | 29 ms |
| upcoming event search includes price-range boundaries and zero-price events | passed | 29 ms |
| upcoming event search combines all filters using AND while excluding past matches | passed | 14 ms |
| upcoming event search rejects invalid ranges, impossible dates and non-scalar or unknown parameters | passed | 75 ms |
| upcoming event search returns an empty list when no upcoming events match | passed | 14 ms |

### [backend/tests/integration/events.test.js](backend/tests/integration/events.test.js)

| Test | Result | Duration |
|---|---|---:|
| admin event management rejects past starts and keeps current-minute and later events visible | passed | 116 ms |
| admin event management creates and persists all event fields for an admin | passed | 28 ms |
| admin event management rejects invalid creation data without persisting it | passed | 24 ms |
| admin event management rejects concurrent duplicate event codes using a unique index | passed | 40 ms |
| admin event management requires authentication on all event mutations | passed | 45 ms |
| admin event management forbids regular users from all event mutations | passed | 56 ms |
| admin event management updates supplied fields while preserving the remaining event data | passed | 57 ms |
| admin event management rejects a conflicting event code on update without changing the event | passed | 55 ms |
| admin event management rejects invalid updates and operator injection without altering stored data | passed | 49 ms |
| admin event management deletes an event and returns an empty response | passed | 73 ms |
| admin event management reports invalid identifiers and missing events clearly | passed | 47 ms |

## Frontend

### [frontend/tests/App.test.jsx](frontend/tests/App.test.jsx)

| Test | Result | Duration |
|---|---|---:|
| renders the project shell with an accessible title | passed | 109 ms |

### [frontend/tests/flows.test.jsx](frontend/tests/flows.test.jsx)

| Test | Result | Duration |
|---|---|---:|
| signs in, loads protected events and signs out without retaining credentials | passed | 729 ms |
| registers using the assessment API and signs the new user in | passed | 208 ms |
| displays a failed login clearly and permits retry | passed | 88 ms |
| combines search filters through the search API and displays an empty state | passed | 348 ms |
| rejects reversed filter ranges before sending a search request | passed | 172 ms |
| disables booking for sold-out and already-started events | passed | 109 ms |
| books a chosen ticket quantity, shows the total and refreshes availability | passed | 299 ms |
| shows booking event details and cancels only eligible bookings after confirmation | passed | 202 ms |
| updates the dashboard and open ticket dialog after other users book and cancel | passed | 243 ms |
| allows admins to create, edit, add seats and delete through the existing APIs | passed | 866 ms |
| hides admin controls for regular users and clears an expired session | passed | 184 ms |
