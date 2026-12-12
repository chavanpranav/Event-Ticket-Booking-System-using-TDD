# Module 1 test report

Verified on 2026-12-12 with Node.js 24.15.0, npm 11.12.1, Jest 30.5.2 and a real local MongoDB 8.3 service.

## Automated results

Exactly 10 test cases are retained, as requested. No parameterized expansion or additional hidden cases are used.

| # | Test | Result |
| --- | --- | --- |
| 1 | Read MongoDB URI and default HTTP port | Pass |
| 2 | Reject a missing MongoDB connection string | Pass |
| 3 | Reject a port that is not an integer | Pass |
| 4 | Report connection failure without credentials | Pass |
| 5 | Return the JSON health response | Pass |
| 6 | Connect before HTTP starts and close both resources safely | Pass |
| 7 | Do not listen when database connection fails | Pass |
| 8 | Disconnect MongoDB if the HTTP port is occupied | Pass |
| 9 | Render the React project heading | Pass |
| 10 | Persist and retrieve a record across real MongoDB connections | Pass |

`npm run test:coverage`: **5 suites, 9 tests passed**.

`npm run test:integration`: **1 suite, 1 test passed**, using `mongodb://127.0.0.1:27017/event_ticket_booking_test`.

## Coverage

The unit/frontend coverage run reports 83.87% statements, 66.66% branches, 81.25% functions and 85.96% lines. Integration coverage is not merged into these percentages. `backend/src/index.js` (process wiring) and the frontend mounting entry point are excluded from collection. Some HTTP error branches are outside the reduced suite; these numbers do not represent exhaustive validation.

Generate the local HTML report with `npm run test:coverage` and open `coverage/lcov-report/index.html`.

## Additional verification

- `npm run build`: passed; React and Tailwind assets produced in `frontend/dist`.
- Started the actual backend entry point using the local `.env`; `/api/health` returned HTTP 200 and `{"status":"ok"}`. The smoke-check process was then stopped.
- `git diff --check`: passed.
- `npm audit --omit=dev`: zero vulnerabilities.
- Full dependency audit: 18 moderate findings in transitive Jest/coverage tooling. The compatible audit fix did not resolve them; no forced downgrade or unverified dependency override was applied.

See [the TDD record](module-1-tdd.md) for the failing baseline, test scope change and Green implementation.
