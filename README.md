# Event Ticket Booking System

Incubyte assessment using Node.js, Express, MongoDB/Mongoose, React and Tailwind CSS.

## Gather frontend

### Live seat availability

Dashboards subscribe to authenticated `GET /api/events` with `Accept: text/event-stream`. The server sends a notification after booking, cancellation or a seat adjustment succeeds. Each dashboard fetches fresh results with its existing filters, including after reconnecting. Notifications contain no booking or user data.

Allow streaming through the API proxy with response buffering disabled. The subscription renews every 45 seconds to check authentication. Notifications are local to one Express process. A deployment with multiple API workers would need a shared notification channel.

### Local setup

Booking and cancellation use transactions. A standalone MongoDB server on port 27017 cannot run them. For an already initialized local replica set, start it from the project root after a reboot with the following PowerShell command and keep that terminal running.

```powershell
& 'C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe' --dbpath .mongodb/replica --replSet eventTicketsRs --port 27018 --bind_ip 127.0.0.1
```

Use the replica set URI in `backend/.env.example` for this setup. Changing the URI does not copy existing data. Event creation and editing accept the current minute or later. Booking closes at the actual start time.

Register or sign in to search upcoming events, book tickets and cancel eligible bookings. Admins can create, edit and delete events and add seats. Prices display in INR and times use the browser's local timezone. Booking history includes the event summary when available and preserves the original total when events change.

With the replica set and backend environment configured below, run `npm run dev:backend` and `npm run dev:frontend` in separate terminals. Vite forwards `/api` to port 3000 during development and preview. Set `API_PROXY_TARGET` before starting Vite to use another backend. In production route `/api` to Express on the same origin.

### Screenshots

![Discover events on desktop](docs/screenshots/events1440.png)

[Mobile dashboard](docs/screenshots/events390.png) · [My bookings](docs/screenshots/bookings.png) · [Manage events](docs/screenshots/manage.png) · [Desktop sign-in](docs/screenshots/login1440.png) · [Mobile sign-in](docs/screenshots/login390.png)

In two separate demo sessions, one user booked a ticket for **Jazz under the stars**. The other dashboard went from [5 seats](docs/screenshots/events1440.png) to [4 seats](docs/screenshots/after-booking.png) and returned to 5 after cancellation, without a page refresh.

OpenAI Codex assisted with the ten frontend journey tests, React components, Tailwind styling, booking summaries and browser verification. The frontend tests simulate API responses. A separate Edge check exercised sign-in, booking and cancellation against Express and MongoDB.

## Module 7

Private booking history and owner-only cancellation are implemented through `GET /api/bookings/me` and `POST /api/bookings/:id/cancel`. Cancellation restores seats and changes status atomically, rejects started events, and prevents duplicate restoration. See [M7 API and test report](docs/module-7.md). All 70 tests pass: 19 unit/frontend and 51 integration, including 10 new M7 cases. A replica set is required for cancellation as well as ticket booking.

## Module 6

Ticket booking and admin seat additions are implemented through the assessment's `POST /api/events/:id/book` and `POST /api/events/:id/add-seats` endpoints. Booking records and seat deductions commit together in a transaction. **M6 requires a MongoDB replica set; standalone MongoDB is insufficient.** See [M6 API, replica-set setup and test report](docs/module-6.md). At delivery, 10 new tests plus 3 selected regression tests passed under a temporary testing rule that was subsequently withdrawn; the full prior suite was not rerun for that delivery.

## Development rules

- Follow the assessment PDF and supplied schema; implement only the requested module and only its assessment-defined endpoints.
- Write tests before functionality and follow Red-Green-Refactor, clean code, SOLID, validation and exception handling.
- Write 10 focused test cases for each new module. Run the relevant existing regression suites as needed to verify changes; there is no limit of 2-3 randomly selected tests.
- Create and push meaningful TDD commits with AI co-authorship. Maintain the My AI Usage section and preserve the complete conversation export for submission.

## Module 5

The assessment's protected `GET /api/events` and `GET /api/events/search` endpoints now return upcoming events and support combined name, venue, category, date and price filters. See [M5 query parameters and test report](docs/module-5.md). There are now 50 passing tests: 19 unit/frontend and 31 integration, including 10 new search cases. Earlier module counts below are historical.

## Module 4

The Event model and admin-only `POST /api/events`, `PUT /api/events/:id`, and `DELETE /api/events/:id` are implemented. See [Module 4 API, validation and test report](docs/module-4.md). Ten new tests bring the total to 40 passing tests (19 unit/frontend and 21 integration). Counts in earlier module sections describe those delivery stages.

## Module 3

JWT authentication and role-based access control are now available as independent reusable middleware. See [Module 3 usage and test report](docs/module-3.md). Ten focused middleware tests bring the total to 30 passing tests (19 unit/frontend and 11 integration). Earlier module counts below describe their delivery stages.

## Module 2

Registration, login, JWT authentication and role authorization are now implemented. See [Module 2 API, configuration and TDD notes](docs/module-2.md). Set a random `JWT_SECRET` in `backend/.env` before starting the backend. There are now 20 tests overall: the original 10 plus 10 authentication cases. The Module 1 descriptions and audit results below are historical records of that module.

## Module 1 scope

Project setup and database connection are implemented:

- npm workspaces for the backend and frontend, with a committed dependency lockfile.
- Express app with `GET /api/health`, JSON errors and bounded JSON request bodies.
- MongoDB connection through Mongoose, validated environment settings, a five-second server selection timeout and credential-safe connection errors.
- HTTP starts only after MongoDB connects. Startup failure releases the connection; shutdown closes HTTP and MongoDB.
- React/Vite shell styled with Tailwind CSS.
- Exactly 10 tests: 9 unit/frontend tests and 1 real MongoDB integration test.

The supplied [database schema](docs/database-schema.md) is the reference for subsequent modules. User, event and booking models, authentication (JWT/bcrypt), and business endpoints are not part of Module 1.

## Requirements

- Node.js 24 and npm (the development environment used Node 24.15.0).
- A transaction-capable MongoDB replica set or Atlas deployment. Follow the [M6 local replica-set setup](docs/module-6.md) before booking tickets.
- Git.

## Install and run

From the repository root:

```sh
npm ci
```

Create `backend/.env` from `backend/.env.example`. In PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
```

On macOS/Linux:

```sh
cp backend/.env.example backend/.env
```

Do not overwrite an existing `.env` with your own credentials. The example uses:

```dotenv
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27018/event_ticket_booking?replicaSet=eventTicketsRs
```

Replace `MONGODB_URI` if using Atlas and configure a random `JWT_SECRET` as described in Module 2. Environment variables already set in the shell take precedence over the file. The URI stays on the backend and `.env` files are ignored by Git. Ensure the replica set is running before starting the API. An existing `.env` pointing to standalone MongoDB must be updated or overridden for M6 booking.

Start these in separate terminals from the repository root:

```sh
npm run dev:backend
```

```sh
npm run dev:frontend
```

Vite prints the frontend URL (normally `http://localhost:5173`). Its development proxy sends `/api` requests to `http://127.0.0.1:3000`; update `frontend/vite.config.js` if changing the backend port. The frontend currently displays only the initial project shell.

Visit `http://localhost:3000/api/health` for `{ "status": "ok" }`. This endpoint checks HTTP liveness, not ongoing database readiness. Use Ctrl+C to stop the servers. `npm start` starts the backend without watch mode.

Startup now initializes the User, Event and Booking models and their indexes. It does not seed application records.

## Tests and build

Run the new module's 10 tests and the relevant existing regression suites. For M6's focused tests, use a dedicated real replica-set test database. PowerShell:

```powershell
$env:TEST_MONGODB_URI='mongodb://127.0.0.1:27018/event_ticket_booking_test?replicaSet=eventTicketsRs'
npm run test:integration -- --runTestsByPath backend/tests/integration/bookings.test.js
```

macOS/Linux:

```sh
TEST_MONGODB_URI='mongodb://127.0.0.1:27018/event_ticket_booking_test?replicaSet=eventTicketsRs' npm run test:integration -- --runTestsByPath backend/tests/integration/bookings.test.js
```

See the [M6 test report](docs/module-6.md) for its historical verification results. Use `npm test` for unit/frontend tests and `npm run test:integration` for the full integration suite when relevant. Integration tests require `TEST_MONGODB_URI` explicitly and create uniquely named probe collections, then remove only those collections and close the connection. They do not drop the database. Test credentials need permission to create, read, write and drop those collections.

```sh
npm run build
npm run preview --workspace frontend
```

The production frontend is written to `frontend/dist`. The preview command previews those static assets; production API hosting is outside Module 1. Generated build and coverage files are ignored by Git.

See the [TDD record](docs/module-1-tdd.md) and [test report](docs/module-1-test-report.md). The focused test count is the user's requested limit; it is not exhaustive coverage of every error path.

## Structure

```text
backend/
  src/config/       Environment validation and MongoDB connection
  src/app.js        Express app, independent of listening or database startup
  src/server.js     Server lifecycle with injectable database dependency
  src/index.js      Environment loading and process signal wiring
  tests/            Unit tests and real MongoDB integration test
frontend/
  src/              React shell and Tailwind entry point
  tests/            React shell test
docs/               Supplied schema, TDD record and test report
prompts/            Assessment conversation export instructions
```

## Dependency notes

The MongoDB driver currently requires an explicit OS runtime adapter under Jest; the connection module includes the documented workaround for [NODE-7832](https://jira.mongodb.org/browse/NODE-7832). Normal application startup uses the same connection code.

On 2026-12-12, `npm audit --omit=dev` reported zero vulnerabilities. The complete audit reported 18 moderate findings in transitive Jest/coverage tooling (`glob`/`minimatch`). A compatible `npm audit fix` did not resolve them. No forced downgrade or unverified major-version override was applied. Recheck upstream fixes before submission.

Implementation references: [Mongoose connections](https://mongoosejs.com/docs/connections.html), [Tailwind with Vite](https://tailwindcss.com/docs/installation/using-vite), and [Vite setup](https://vite.dev/guide/).

## My AI Usage

For M7, OpenAI Codex wrote ten focused tests first, implemented private history and transactional owner-only cancellation, shared booking error handling and transaction options, and verified all existing regression suites. The TDD commits include AI attribution.

For M6, OpenAI Codex wrote ten booking tests first, implemented transactional booking and atomic seat additions, provisioned an isolated test replica set, extracted business logic, and ran three randomly selected relevant regression cases under the revised development rule. The TDD commits include AI attribution.

For M5, OpenAI Codex verified endpoint paths against the assessment PDF, wrote ten focused search tests, implemented combined filters and parameter validation, shared date parsing, and ran regression checks. The TDD commits include AI attribution.

For Module 4, OpenAI Codex wrote ten event-management tests first, implemented the schema and three protected endpoints, extracted request validation, checked MongoDB uniqueness and permissions, and ran regression tests. AI co-authorship is included in the Red, Green and Refactor commits.

For Module 3, OpenAI Codex wrote ten focused middleware tests, extracted the guards already introduced in Module 2, shared public-user serialization, verified regressions and documented the middleware. Red, Green and Refactor commits preserve this work with AI attribution.

For Module 2, OpenAI Codex wrote ten tests first, implemented registration/login and role guards, extracted credential validation, ran the existing and new suites, and prepared API documentation. See the Module 2 notes and co-authored commits. The complete conversation export remains required before submission.

- **Tool:** OpenAI Codex.
- **Use in Module 1:** Reading the assessment, interpreting the supplied database diagram, setting up npm workspaces, writing and running tests before implementation, implementing the connection and project shell, diagnosing integration failures, refactoring duplicated validation, and writing setup documentation. The suite was reduced to 10 tests at the user's request. Codex created and pushed the TDD commits with user authorization.
- **Workflow observation:** AI assistance helped turn the setup requirements into explicit tests, including connection failures and server lifecycle behavior. The project owner still needs to review and understand the code and add their own reflection before submission; no personal reflection is claimed on their behalf.
- **Attribution:** Every AI-assisted commit includes `Co-authored-by: OpenAI Codex <codex@users.noreply.github.com>` after two blank lines.
- **History:** The full conversation export is a required submission item. See [prompts/README.md](prompts/README.md); a summary does not meet the assessment requirement.
