# from-the-top

## Development

Install the frontend and backend dependencies, then start the backend and Vite
development server in separate terminals:

```sh
npm install
npm --prefix backend install
npm --prefix backend start
npm run dev
```

The Vite server proxies `/api` requests to `http://localhost:3001`.

For production, configure `DEMO_USERNAME`, `DEMO_PASSWORD`, and `DEMO_ROLE`
(`admin` or `user`) in `backend/.env`. Production startup rejects missing
authentication configuration, uses secure/strict session cookies, and throttles
repeated failed login attempts. Development defaults remain available locally.

## Neo4j migrations

Neo4j schema and data changes must be added as versioned Cypher files in
`neo4j/migrations`. Do not apply those changes manually or from application
startup logic.

Configure `backend/.env` with `NEO4J_URI`, `NEO4J_USERNAME`, and
`NEO4J_PASSWORD`, then run migrations explicitly:

```sh
npm run migrate:neo4j
```

The migration runner applies pending files in version order and records applied
versions as `SchemaMigration` nodes. It is intentionally not called by
`backend/server.js`.

The current authorization model defines `admin` and `user` roles. The
`V003__Assign_demo_user_admin_role.cypher` migration assigns the demo user to
the admin role. Permissions are loaded from Neo4j when a session is created;
role and permission changes must be delivered through new migrations.

## Tests

```sh
npm test
npm run build
npm run lint
```
