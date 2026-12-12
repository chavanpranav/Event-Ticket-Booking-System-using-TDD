# Module 5: event search and filtering

Implements only the assessment's read endpoints: `GET /api/events` and `GET /api/events/search`. Both require a valid JWT bearer token and are accessible to regular users and admins. Existing event mutations remain admin-only. This module provides backend listing/search responses; the frontend remains the existing project shell.

## Listing

`GET /api/events` returns HTTP 200 with `{ "events": [...] }`. Events must start strictly after the current server time. Results are sorted by `dateTime` ascending, then `_id` for ties. Sold-out events remain visible. There is no pagination or result cap, so the response includes all upcoming events. Use the search endpoint for filtering.

## Search

`GET /api/events/search` returns the same response format and sort order. No filters returns all upcoming events. Filters combine using AND and never include past or already-started events. No matches returns HTTP 200 with `{ "events": [] }`.

| Query parameter | Behavior |
| --- | --- |
| `name` | Case-insensitive literal substring |
| `venue` | Case-insensitive literal substring |
| `category` | Case-insensitive exact match |
| `startDate` | Inclusive lower date boundary |
| `endDate` | Inclusive upper date boundary |
| `minPrice` | Inclusive minimum ticket price |
| `maxPrice` | Inclusive maximum ticket price |

For example:

```text
GET /api/events/search?name=jazz&venue=hall&category=concert&startDate=2035-06-01&endDate=2035-06-30&minPrice=0&maxPrice=50
Authorization: Bearer <token>
```

The PDF specifies the two endpoint paths and filter types; query parameter names and matching conventions above are this module's documented API contract.

Dates accept `YYYY-MM-DD` or ISO date-times with seconds and an explicit timezone. Date-only lower bounds start at 00:00:00.000 UTC; date-only upper bounds end at 23:59:59.999 UTC. Either range boundary can be omitted. Equal boundaries are valid. A range entirely in the past returns no events.

Prices accept nonnegative decimal strings, including zero. Negative values, partial numbers, scientific notation and non-finite numbers are rejected. Text is trimmed, and regex metacharacters are escaped so search input is literal text rather than an executable regex pattern.

Unknown parameters, repeated/non-scalar parameters, blank values, values longer than 200 characters, impossible calendar dates and reversed ranges return HTTP 400 with a descriptive `error`. Authentication failures return 401; unexpected database errors use the existing safe 500 handler. Query objects from the request are never passed directly to MongoDB.

## TDD record and test report

Ten focused tests were written first. The Red run reported nine failing tests and one passing authentication test because the existing router blocked regular-user access. Green added the two protected GET routes before the admin-only mutation middleware. Refactor shares ISO date-time parsing between event writes and search, avoiding a dependency from search validation on the entire event-write validator.

The tests cover upcoming chronological listing, authentication on both read routes, literal name matching, venue matching, exact category matching, inclusive date ranges and whole UTC days, inclusive/open-ended price ranges, all filters combined, invalid parameters, and empty matches.

Validation on 2026-12-12:

- `npm test`: 19 tests pass.
- `npm run test:integration`: 31 tests pass against real local MongoDB.
- Total: 50 passing tests, including exactly 10 new M5 cases.

Set `TEST_MONGODB_URI` to a dedicated test database before running integration tests. Fixtures use relative future/past dates and uniquely named collections; only those collections are removed afterward. The suite is focused rather than exhaustive.

## AI usage

OpenAI Codex checked the assessment endpoints, wrote tests before implementation, implemented search and filtering, extracted shared date parsing and verified the existing modules. Red, Green and Refactor commits include AI co-authorship. The complete conversation export remains required in the final assessment submission.
