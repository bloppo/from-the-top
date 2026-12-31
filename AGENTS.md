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
# Development Guidelines

## Planning and Approval

Before modifying any files:

1. Examine the existing code and project architecture.
2. Explain your understanding of the requested change.
3. Present a proposed implementation plan.
4. Identify the files to be created, modified, or deleted.
5. Explain why each change is necessary.
6. Identify dependencies, architectural implications, and potential risks.
7. Describe how the changes will be tested.
8. Identify any unresolved requirements or assumptions.

**Do not modify any files until I explicitly approve the plan.**

## Implementation Guidelines

- Prefer small, incremental changes.
- Preserve existing functionality.
- Follow established architectural patterns and coding conventions.
- Avoid unnecessary refactoring.
- Do not introduce additional dependencies without approval.
- Do not expand the scope beyond the approved plan.
- If implementation reveals a need to deviate from the approved plan, stop and request approval.

## Verification

After implementing the approved changes:

- Run applicable tests, linting, and build checks.
- Report the results.
- Summarize the changes made.
- Identify any remaining issues or concerns.

## Development Workflow

Explore → Plan → Approve → Implement → Verify → Review.
