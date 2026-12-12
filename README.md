# Gather · Event Ticket Booking System

Gather is a full-stack event booking application built for the Incubyte Software Craftsperson Apprentice Assessment. Users can find events, book tickets and manage their own bookings. Organizers with the admin role can create, edit and delete events and add seats.

[Setup](#local-setup) · [Tests](#tests) · [Screenshots](#screenshots) · [My AI Usage](#my-ai-usage)

## Features

- **Find events.** Combine name, venue, category, date and price filters. The dashboard displays prices in INR and times in the browser’s local time zone.
- **Book tickets.** The server checks availability, calculates the total at the current ticket price and saves the booking and seat deduction in one MongoDB transaction. Later price changes do not affect existing totals.
- **Manage bookings.** Only the booking owner can cancel before the event starts. Cancellation updates the booking status and restores seats in one transaction, so seats cannot be restored twice.
- **Schedule events.** Admins can set a start time in the current minute or later. Booking closes at the actual start time.
- **See availability change.** Dashboards and open booking dialogs update after other users book or cancel. Active search filters stay in place.

## Technology

| Layer | Tools |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express, JWT, bcrypt |
| Database | MongoDB, Mongoose · [Database schema](docs/database-schema.md) |
| Tests | Jest, Supertest, React Testing Library, jsdom |

## Local setup

Use Node.js 24 and npm. Run commands from the repository root unless indicated otherwise.

### 1. Install dependencies

```sh
npm ci
```

### 2. Configure MongoDB

**Booking and cancellation require transactions.** Use a MongoDB replica set or a transaction-capable Atlas deployment. If you already have one, skip to step 3.

For a local single-node replica set, put `mongod` and `mongosh` on your PATH. Create the data directory once, then start MongoDB and leave that terminal open.

```sh
node -e "require('node:fs').mkdirSync('.mongodb/replica', { recursive: true })"
mongod --dbpath .mongodb/replica --replSet eventTicketsRs --port 27018 --bind_ip 127.0.0.1
```

In a second terminal, initialize the replica set **once**.

```sh
mongosh "mongodb://127.0.0.1:27018" --eval 'rs.initiate({_id:"eventTicketsRs",members:[{_id:0,host:"localhost:27018"}]})'
```

On subsequent starts, rerun only the `mongod` command. Changing the connection URI does not migrate existing data.

### 3. Configure the backend

For a new installation, copy [backend/.env.example](backend/.env.example) to `backend/.env`. Keep an existing configuration if it already points to your replica set.

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Local default in the example file or your deployment’s connection string |
| `JWT_SECRET` | Replace the placeholder with a random secret generated below |
| `PORT` | Defaults to `3000` |

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 4. Start the app

Run each command in a separate terminal.

```sh
npm run dev:backend
```

```sh
npm run dev:frontend
```

Open the URL printed by Vite, usually [localhost:5173](http://localhost:5173). Check [API health](http://localhost:3000/api/health) to confirm Express is responding. If the backend uses a different port, set `API_PROXY_TARGET` before starting Vite.

A fresh database contains no sample events or accounts. Register a user through the app. To set up a local admin, use MongoDB Compass or `mongosh` to set that account’s `role` to `admin` in the application’s `users` collection, then sign in again.

## Tests

The [test report from 12 December 2026](TEST_REPORT.md) records **83 passing tests across 13 suites**. It includes 18 backend unit tests, 53 MongoDB integration tests and 12 frontend tests. The frontend tests use mocked API responses.

| Run from | Command | Scope |
| --- | --- | --- |
| Repository root | `npm test` | Backend unit and frontend tests |
| Repository root | `npm run test:all` | All suites, including integration |
| Repository root or `backend/` | `npm run test:integration` | MongoDB integration tests |
| `backend/` | `npm test` | Backend unit tests |
| `frontend/` | `npm test` | Frontend tests |

For integration tests, set `TEST_MONGODB_URI` in the terminal running the tests. Use a separate test database on a running replica set.

**Git Bash, macOS or Linux**

```sh
export TEST_MONGODB_URI='mongodb://127.0.0.1:27018/event_ticket_booking_test?replicaSet=eventTicketsRs'
npm run test:all
```

**PowerShell**

```powershell
$env:TEST_MONGODB_URI='mongodb://127.0.0.1:27018/event_ticket_booking_test?replicaSet=eventTicketsRs'
npm run test:all
```

## Build and live updates

Run `npm run build` to generate `frontend/dist`. With Express running, use `npm run preview --workspace frontend` to preview the build.

In production, route `/api` to Express on the same origin and disable proxy buffering for event streams. Dashboards subscribe to authenticated `GET /api/events` with `Accept: text/event-stream`. Notifications contain no user or booking details. Each dashboard fetches the latest matching events after a notification or reconnection.

The subscription renews every 45 seconds to recheck authentication. Notifications are local to one Express process. Multiple API workers would need a shared notification channel.

## Screenshots

![Discover events on desktop](docs/screenshots/events1440.png)

[My bookings](docs/screenshots/bookings.png) · [Manage events](docs/screenshots/manage.png) · [Desktop sign-in](docs/screenshots/login1440.png) · [Mobile sign-in](docs/screenshots/login390.png)

In two separate demo sessions, one user booked a ticket for **Jazz under the stars**. The other dashboard went from [5 seats](docs/screenshots/events1440.png) to [4 seats](docs/screenshots/after-booking.png) and returned to 5 after cancellation, without a page refresh.

## My AI Usage

OpenAI Codex assisted with development, testing and documentation. The project’s [conversation link](prompts/conversationUrl.txt) and AI co-authorship trailers in Git record this work.

- **Planning and tests.** Codex reviewed the assessment PDF and supplied database diagram, translated requirements into test cases and ran failing tests before implementing features.
- **Implementation.** Codex wrote and refactored Express routes, authentication and role checks, event filters, MongoDB booking transactions, React components and Tailwind styles.
- **Debugging and verification.** Codex diagnosed the transaction failure on standalone MongoDB, configured a local replica set and checked booking and cancellation in separate Edge sessions. It also reproduced and fixed the missing npm test scripts.
- **Documentation.** Codex captured screenshots using demo data, generated the test report from Jest results and updated this README.

One example of the Red–Green–Refactor workflow is the live availability fix. Codex wrote [failing tests for stale dashboards](https://github.com/chavanpranav/Event-Ticket-Booking-System-using-TDD/commit/444691e), [implemented seat notifications](https://github.com/chavanpranav/Event-Ticket-Booking-System-using-TDD/commit/8b89a66) and [refactored refresh and reconnect handling](https://github.com/chavanpranav/Event-Ticket-Booking-System-using-TDD/commit/e567458).
