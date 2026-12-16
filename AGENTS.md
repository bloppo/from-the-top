Before editing any code, explain your plan, list files to change, and wait for my approval.

## Neo4j database changes

- Use migrations for all Neo4j database changes. Do not apply schema or data changes manually or only through application startup logic.

## Testing conventions

- Run `npm test` for the complete frontend and backend Jest suite.
- Use `npm run test:watch` while developing and `npm run test:coverage` for coverage reports.
- Frontend tests use React Testing Library with `jest-dom` and `user-event` where interaction fidelity matters.
- Backend tests use Supertest against the exported Express app; do not start a network listener in tests.
- Mock external services such as Neo4j in unit tests. Do not require a running database for the test suite.
