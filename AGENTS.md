Before editing any code, explain your plan, list files to change, and wait for my approval.

## Neo4j database changes

- Use migrations for Neo4j schema changes, constraints, indexes, default roles,
  permissions, and bootstrap/system data. Do not apply those changes manually
  or only through application startup logic.
- Runtime user-management operations may mutate user records and role
  assignments through authenticated service endpoints. They must be
  permission-protected, validated, transactional, audited where supported,
  covered by mocked-Neo4j tests, and must preserve the last active admin.
- Runtime role and permission administration may use authenticated service
  endpoints with the same requirements. Schema and bootstrap authorization
  changes remain migration-managed.

## Testing conventions

- Run `npm test` for the complete frontend and backend Jest suite.
- Use `npm run test:watch` while developing and `npm run test:coverage` for coverage reports.
- Frontend tests use React Testing Library with `jest-dom` and `user-event` where interaction fidelity matters.
- Backend tests use Supertest against the exported Express app; do not start a network listener in tests.
- Mock external services such as Neo4j in unit tests. Do not require a running database for the test suite.
