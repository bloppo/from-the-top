# from-the-top

Authenticated React/Vite frontend with an Express API, Neo4j persistence, and
role-based authorization.

## Architecture

- **Frontend:** React 19, TypeScript, Vite, React Router, Tailwind CSS, and
  shadcn/Radix-style UI components.
- **Backend:** Express 5 in `backend/server.js`.
- **Authentication:** Server-managed `HttpOnly` session cookie with a
  15-minute sliding inactivity timeout.
- **Database:** Neo4j accessed through `neo4j-driver`.
- **Sessions:** PostgreSQL-backed session records with a 15-minute sliding
  expiration.
- **Authorization:** `admin` and `user` roles with migration-managed
  permissions.

## Requirements

- Node.js and npm.
- A running Neo4j instance for migrations and user/access-control APIs.
- A running PostgreSQL instance for shared sessions.

## Local setup

Install dependencies:

```sh
npm install
npm --prefix backend install
```

Create `backend/.env`:

```dotenv
NEO4J_URI=bolt://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=your-password
DATABASE_URL=postgresql://postgres:your-password@localhost:5432/from_the_top
```

For production, also configure:

```dotenv
NODE_ENV=production
```

Production startup rejects missing Neo4j authentication configuration. In
development, the seeded migration credentials are `demo` / `demo`; change or
replace them through a new migration before production deployment.

## Database migrations

All Neo4j schema and authorization data changes must be versioned Cypher
migrations in `neo4j/migrations`. Do not apply them manually or from
application startup logic.

Run pending migrations explicitly:

```sh
npm run migrate:neo4j
```

The runner applies migrations in version order and records completed versions
as `SchemaMigration` nodes. It is not invoked by `backend/server.js` and is
safe to run again after a successful migration.

Current migrations:

- `V001__Create_user_constraint.cypher`: creates the `USER.id` uniqueness
  constraint.
- `V002__Seed_roles_and_permissions.cypher`: creates the `admin` and `user`
  roles and initial permissions.
- `V003__Assign_demo_user_admin_role.cypher`: assigns the demo user to `admin`.
- `V004__Add_persistent_demo_credentials.cypher`: stores the seeded demo
  password hash and salt on the Neo4j user.
- `V005__Provision_configured_user.cypher`: provisions a username, password
  hash, and role from environment variables without committing credentials.
- `V006__Add_user_management_permission.cypher`: grants the runtime user
  management permission to the admin role.
- `V007__Reset_configured_user_credentials.cypher`: resets a configured
  user’s password from environment variables without committing credentials.
- `V008__Reset_existing_user_credentials.cypher`: retries a password reset and
  fails if the configured username does not exist.
- `V009__Add_access_control_management_permission.cypher`: grants runtime role
  and permission management to the admin role.

Role and permission changes must be delivered through new migrations. Runtime
user creation, password changes, role assignment, and disabling are handled by
the authenticated user-management API and are not individual migrations.

### Provision a user

Set these variables only in the shell or a local, ignored environment file:

```powershell
$env:MIGRATION_USERNAME = 'admin'
$env:MIGRATION_PASSWORD = 'use-a-strong-password'
$env:MIGRATION_ROLE = 'admin'
npm run migrate:neo4j
```

The runner generates a random salt and `scrypt` hash locally, substitutes them
only while applying parameterized migrations, and never writes plaintext
credentials to the repository. Passwords must be at least 12 characters and
include lowercase, uppercase, a number, and a symbol.

For production, use the pending reset migration with a known existing username.
Set the variables and run the migration in the same PowerShell command/session:

```powershell
$env:MIGRATION_USERNAME = 'admin'
$env:MIGRATION_PASSWORD = 'use-a-strong-password-with-symbol-1'
npm.cmd run migrate:neo4j
```

In production, the seeded `demo` account is rejected by the backend. Use an
explicitly provisioned account instead.

## Running the application

Start the backend and frontend in separate terminals:

```sh
npm --prefix backend start
npm run dev
```

The Vite development server proxies `/api` requests to
`http://localhost:3001`.

## Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/login` | Public | Sign in |
| `/` | Authenticated | 3D cube page |
| `/page2` | Authenticated | API and user data demo |
| `/page3` | Authenticated | 3D cube page |
| `/access-control` | Authenticated with `access-control:read` | View roles and permissions |
| `/starter` | Authenticated | Original starter page |

Unknown authenticated routes display the protected 404 page.

## API endpoints

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/login` | Public | Create a session |
| `GET /api/session` | Authenticated | Read and refresh the current session |
| `POST /api/logout` | Public | Invalidate the current session |
| `GET /api/hello` | Authenticated | Return a sample response |
| `GET /api/users` | `users:read` | Read Neo4j users |
| `GET /api/users/manage` | `users:read` | Read users and assigned roles |
| `POST /api/users/manage` | `users:manage` | Create a user |
| `PATCH /api/users/manage/:username` | `users:manage` | Change password, role, or disabled state |
| `GET /api/access-control` | `access-control:read` | Read roles and permissions |
| `POST /api/access-control/roles` | `access-control:manage` | Create a role and permissions |
| `PATCH /api/access-control/roles/:role` | `access-control:manage` | Replace a role’s permissions |
| `DELETE /api/access-control/roles/:role` | `access-control:manage` | Delete an unassigned role |
| `GET /api/audit-log` | `access-control:read` | Read recent audit events |

The session is assigned its role and permissions from Neo4j. Password hashes
and salts are also read from Neo4j; plaintext passwords are never stored. The
backend stores session records in PostgreSQL. The `app_sessions` table is
created automatically when the backend connects. Audit events are stored in the
PostgreSQL `audit_events` table and exclude passwords. Production readiness
checks require PostgreSQL and Neo4j.

## Production readiness

The backend exposes `GET /api/health/ready` for a load balancer or deployment
health check. It returns `200` only when Neo4j connectivity is available and
returns `503` otherwise.

In production, `NODE_ENV`, `NEO4J_URI`, `NEO4J_USERNAME`, and
`NEO4J_PASSWORD` are required. Do not store production secrets in source
control.

Before production deployment, use managed PostgreSQL/Neo4j services and
deployment-specific secret management. Persistent users should replace the
seeded demo account through migrations while preserving the current `HttpOnly`
cookie and permission middleware contracts.

## Roles and permissions

The initial model includes:

- `admin`: `users:read`, `users:manage`, `access-control:read`,
  `access-control:manage`
- `user`: no initial permissions

Authorization is enforced by backend middleware; hiding a navigation item is
not considered a security boundary.

## Tests and checks

```sh
npm test
npm run test:coverage
npm run build
npm run lint
```

Frontend tests use React Testing Library and backend tests use Supertest with
Neo4j mocked. Tests do not require a running database.

## Current limitations

- The seeded demo account remains for development and is rejected in
  production.
- Role and permission definitions remain migration managed; the Access Control
  page does not create new roles or permissions.
- Runtime user mutations require `users:manage` and invalidate the affected
  user's active sessions.
- Runtime role and permission mutations require `access-control:manage`;
  deleting the built-in admin role and removing its required permissions are
  blocked.
- Authentication and user-management events are emitted as structured logs;
  passwords are never included.
- Production still requires operational PostgreSQL/Neo4j readiness checks and
  deployment-specific secret management.
