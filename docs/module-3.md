# Module 3: JWT authentication and role-based access control

Module 2 introduced basic guards inside the auth router. Module 3 extracts them into `backend/src/middleware/auth.js`, making middleware usable independently of registration and login. `createAuth` still exposes both guards for compatibility. No event, booking or frontend functionality is added.

## Usage

```js
const { createAuthMiddleware } = require('./middleware/auth');
const { User } = require('./models/User');
const { authenticate, authorize } = createAuthMiddleware({
  User,
  secret: process.env.JWT_SECRET,
});

// Attach these to a route when its module is implemented:
// router.get(path, authenticate, authorize('admin'), handler);
// router.get(path, authenticate, authorize('user', 'admin'), handler);
```

Always apply `authenticate` before `authorize`. Requests send `Authorization: Bearer <token>`. Authentication accepts HS256 signatures with the configured secret, verifies expiry, requires an expiration and a valid MongoDB user ID in `sub`, and loads the current user from MongoDB. Only `_id`, `name`, `email` and `role` are attached to `req.user`. Password hashes are not exposed.

Missing, malformed, invalid or expired credentials and deleted users receive 401. Authenticated users without an allowed role receive 403. An empty role allowlist denies access. Authorization reads the current database role, not a client-supplied JWT role. Database failures are passed to the existing safe error handler as 500 responses.

## TDD record and test report

Ten focused tests were added before extraction. Red failed because the independent middleware module did not exist. Green extracted the guards and passed all cases. Refactor shares public-user serialization and performs secret validation once through middleware creation.

The new tests cover missing headers, malformed bearer headers, wrong signing keys, expired tokens, missing expiration, invalid subject IDs, deleted users, successful admin access with safe user fields, database roles overriding token claims, and safe database error handling.

Validation on 2026-12-12:

- `npm test`: 19 tests pass, including the 10 new middleware cases.
- `npm run test:integration` with a real local MongoDB test database: 11 tests pass.
- Total: 30 tests, with existing Module 1 and Module 2 coverage preserved.

Protected paths used in tests exist only in the test fixture. The module does not introduce production demonstration endpoints. The suite is deliberately limited to the requested ten cases and is not exhaustive security verification.

## AI usage

OpenAI Codex inspected existing code, wrote the tests first, extracted middleware, refactored shared code and ran regression checks. Each TDD commit includes AI co-authorship. The complete conversation must be included in the final assessment history export.
