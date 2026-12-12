# Module 1: project setup and database connection

## Red

Tests were written before application code. The first run on 2026-12-12 produced:

- `npm test`: 5 failing suites because the app, environment, database, server and React shell did not exist.
- `npm run test:integration`: 2 failing suites; the MongoDB adapter did not exist and the startup process could not report the expected configuration error.

The tests specify configuration validation, bounded database connection attempts, safe error messages, server startup ordering, shutdown, JSON responses, the React shell, and persistence across real MongoDB connections.

The Red commit intentionally does not run successfully. The Green commit will introduce the implementation; the Refactor commit will preserve passing behavior while removing duplication.
