# Module 1: project setup and database connection

## Red

Tests were written before application code. The first run on 2026-12-12 produced:

- `npm test`: 5 failing suites because the app, environment, database, server and React shell did not exist.
- `npm run test:integration`: 2 failing suites; the MongoDB adapter did not exist and the startup process could not report the expected configuration error.

The tests specify configuration validation, bounded database connection attempts, safe error messages, server startup ordering, shutdown, JSON responses, the React shell, and persistence across real MongoDB connections.

The Red commit intentionally does not run successfully. The Green commit will introduce the implementation; the Refactor commit will preserve passing behavior while removing duplication.

## Scope adjustment

The user subsequently requested only 7-10 test cases. The revised suite contains exactly 10: three environment tests, one safe connection failure test, one health response test, three server lifecycle tests, one real MongoDB persistence test, and one React shell test. The original Red commit remains as historical evidence; the next test-only commit narrows the suite before the implementation is committed.

## Green

The implementation passed `npm test` (9 tests) and `npm run test:integration` (1 test) on 2026-12-12. `npm run build` also passed.

Two failures guided implementation fixes: Express 5 reports a listen failure through its callback, and the MongoDB driver's runtime detection needs an explicit OS adapter under Jest ([upstream issue NODE-7832](https://jira.mongodb.org/browse/NODE-7832)). The persistence test connects to the installed MongoDB service, writes to a uniquely named probe collection, disconnects, reconnects and reads the same record before cleanup. It uses no in-memory database.
