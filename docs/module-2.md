# Module 2: authentication and authorization

## API

`POST /api/auth/register` accepts `{ "name": "Alex", "email": "alex@example.com", "password": "a-long-password" }` and returns HTTP 201 with `{ "user": { "_id", "name", "email", "role" } }` (field names shown). Email is trimmed and lowercased, with a MongoDB unique index. Concurrent duplicates return 409. Invalid input returns 400. Passwords require at least eight characters and at most 72 UTF-8 bytes and are hashed with bcrypt cost 12. Public registration always assigns `user`, regardless of submitted role.

`POST /api/auth/login` accepts email and password and returns `{ "token": "...", "user": { ... } }`. Incorrect credentials return the same 401 response for unknown users and wrong passwords. Passwords and hashes are never returned. Tokens use HS256 with a one-hour expiry and the user ID as `sub`.

`createAuth` exposes `authenticate` and `authorize(...roles)` middleware for future protected routes. Authentication verifies a bearer token and reloads the current user from MongoDB; authorization checks that user's current role. Missing/invalid authentication returns 401, insufficient role returns 403. No future event or booking routes were added. Admin creation is not exposed publicly.

## Configuration

Set `JWT_SECRET` in `backend/.env` to a randomly generated secret of at least 32 bytes. Generate one locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Do not commit the secret or reuse the example placeholder. Startup validates the secret and waits for the user index before accepting traffic.

## TDD and verification

Ten new integration tests were written first. Red failed because the User/auth modules did not exist. Green passed all ten against real MongoDB. Refactor extracts shared credential validation from the auth router. Existing Module 1 tests remain intact: the total is now 20 tests (9 unit/frontend and 11 integration).

The new tests cover registration/hash secrecy, invalid registration, concurrent duplicate email, privilege escalation prevention, successful login/token expiry, incorrect credentials, malformed login, expired token rejection, authentication/role guards, and JWT-secret validation. Temporary test collections are uniquely named and removed afterward.

Run `npm test`, then set `TEST_MONGODB_URI` to a dedicated database and run `npm run test:integration`. These ten cases are intentionally focused, not exhaustive security testing.

## AI usage

OpenAI Codex wrote tests, implemented the module, diagnosed test results and extracted validation. Commits include AI co-authorship. Include the complete conversation in the assessment's `prompts/` export before submission.

Reference: [jsonwebtoken signing and verification options](https://github.com/auth0/node-jsonwebtoken/blob/master/README.md).
