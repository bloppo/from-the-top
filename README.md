# from-the-top

### Sculpture Designer silhouette extrusion

Open **Image to 3D → Silhouette Extrusion**, then select a PNG, JPEG or WebP.
Automatic selection uses opacity if the image contains transparency. Otherwise
it selects pixels darker than the threshold. Choose a channel explicitly or
invert the selection for a light subject on a dark background.

Select **Generate** to inspect the mask, outline and 3D solid. Model width
fits the selected foreground. Depth is constant. Zero smoothing and zero
simplification retain the sampled pixel edges. Images are sampled at up to
1,024 pixels on the longer side. The simplification tolerance is in millimeters.

By default the largest connected region is retained with its openings.
Keep all regions to produce separate solids. Remove small regions filters
additional specks. Disable Preserve openings to fill enclosed areas. If the
outline crosses itself, reduce smoothing or simplification. For more than
10,000 panels, increase simplification or isolate a smaller set of regions.
Accept a validated preview to use the existing sculpture tools. Saving keeps
the resulting geometry and settings without the source pixels or mask.

### Sculpture Designer image reliefs

Choose **Image to 3D** beside Import and select a local JPEG, PNG or WebP
(up to 25 MB and 40 megapixels). Brightness controls height above a flat base.
Invert depth to raise dark areas. Transparency reduces the sampled height.
This produces a rectangular relief with a closed back, without inferring the
unseen sides of a photographed object.

Set the width, maximum relief depth and base thickness in millimeters. Height
follows the original aspect ratio. Resolution specifies 2–68 samples along the
longer side. Use fewer samples for fewer panels. Smoothing averages neighboring
elevations. Actual thickness depends on the brightest sampled elevation.

Select **Generate**, inspect the 3D preview and validation report, then choose
**Accept model**. Edits require regeneration. Cancel preserves the current design.
Accepted reliefs use the existing mesh, simplification and fabrication tools.
Save stores the filename, source dimensions, generation settings and geometry.
Image pixels stay local. Reselect the original image to regenerate a saved design.

### Sculpture Designer DXF preparation

Choose a scope in **Export & Print** or generate a complete **Sheet Layout**.
Select **Laser cutting · DXF** to preview and validate the selected paths.
**Download DXF** saves the visible drawing. **Download all ZIP** adds a drawing
per pattern or stock sheet and an inventory CSV. Unique patterns carry the
required quantity. Use a physical set or nested layout for every copy.

Drawings use ASCII DXF 2000, millimeters and upward Y. Closed polylines on
CUT_INNER precede CUT_OUTER. Open SCORE_MOUNTAIN, SCORE_VALLEY and SCORE_FLAT
paths follow existing tab hinges. Optional ENGRAVE labels use TEXT. Check font
support, size, layer mapping and order after importing. Exclude the optional
REFERENCE sheet boundary from fabrication.

Kerf compensation starts off. Enter the measured full width to offset exterior
paths outward and openings inward by half that width. Scores stay in place.
Avoid applying compensation again downstream. Regenerate the sheet with more
gap or margin if adjusted paths conflict. Check dimensions on a test piece.
The preview prepares geometry only and does not control a machine.

### Sculpture Designer assembly sequence

Choose **Assembly → Sequence** to preview a suggested build order. Start from a
selected panel or choose another in the starting panel list. Enabled internal
ribs come first. Each connected group starts with a base panel. Other panels
attach at shared edges, with separate steps for closing additional seams and
placing enabled gussets. Instructions use the assigned glue tab and fold angles.

Play, pause, change speed or jump to a fitted step. Restart returns to the first
approach. Drag to orbit, scroll to zoom and right-drag to pan. Toggle exploded
view or hide remaining parts to see the interior. Inspect shows the original
joint measurements. Plans are regenerated in memory. Verify access, dry fit
and clearances before assembly. The animation does not check collisions.

### Sculpture Designer sheet layout

Open **Sheet Layout**, choose stock and components, then select **Generate layout**.
The material profile is shared with fabrication. Enable gussets and ribs in their
workspaces before nesting. Different thicknesses use separate sheets. Enter custom
dimensions in millimeters. Grain lock allows only 0° and 180° rotations.
The worker compares two packing orders and keeps the lower sheet count.
It reserves holes, never mirrors or scales parts, and may leave usable gaps.
Utilization excludes holes and uses full stock area including margins.

Select a part to inspect its position, zoom and drag to pan. Resolve oversized
parts before exporting. All-sheets SVG stacks stock vertically at full size.
For tiled prints choose paper and calibration in Export & Print, then generate
the layout and open Print preview. Use 100% scale, no browser margins and no
headers or footers. Verify the 25 mm calibration square and align tile marks.
Only settings are saved. Generate again after reopening a design.

Authenticated React/Vite frontend with an Express API, Neo4j persistence, and
role-based authorization.

### PostgreSQL deployment planning

Open **ER Designer → Plan deployment**, select a schema in the configured
PostgreSQL database and choose **Check readiness**. This requires `erd:read`,
`erd:create` and `erd:import`. Restart the backend after installing this update.
The planner reads catalog metadata only. It never applies migrations.

The comparison covers the entire selected schema, including unrelated tables.
Use an isolated target schema when possible. Empty schemas are supported.
Inaccessible tables or more than 200 tables prevent a complete check.
The planner checks the connection's read-only setting, schema creation rights,
ownership of affected tables and conflicting relation names.

Review warnings, manual changes and omissions before using **Preview SQL**.
Type conversions and drops are high risk. Risky steps are excluded unless
selected explicitly. A blocked plan can still show draft SQL for review when
only permissions or connection settings are blocking it. A passing check
cannot guarantee data compatibility, locking behavior, dependencies or all
required privileges. Recheck after changes and test scripts on a disposable
database before considering any deployment.

### Controlled PostgreSQL deployment

Apply Neo4j migration `V024__Add_er_deploy_permission.cypher` through the
existing backend migration runner (`npm run migrate` in `backend`). Review
pending migrations first. Restart the backend and sign in again. V024 grants
`erd:deploy` to the admin role. Deployment requires this grant in addition
to all three planner permissions. Only grant it to trusted operators.

1. Back up the database and use a dedicated schema. Test first on a disposable copy.
2. Run **Check readiness**. Review any differences against the saved model.
3. Choose **Review deployment**. The server prepares SQL independently of the
   download preview and its checkboxes. Only the statements in this confirmation
   will be applied. Tables absent from the model are left alone.
4. Check the database, schema, model revision and SQL. Type the exact schema
   name and choose **Deploy now**. The review expires after five minutes and
   is specific to this session and server process.

Supported changes include new tables with keys and typed defaults, foreign
keys between new tables, and new nullable columns without defaults or
constraints on existing ordinary tables. Changes to existing columns, key
removal, many-to-many expansion, inherited tables and unverifiable existing
defaults require manual review outside this workflow. Application session and
audit tables are protected. No client SQL is accepted.

The server checks the saved model revision and catalog again. Deployment can
briefly take exclusive locks on modeled existing tables. Lock waits time out
after three seconds and each statement has a 15-second timeout. A failed
transaction rolls back. Success is audited in the same transaction and failure
is logged separately. A lost connection at commit can leave the outcome
unknown. Inspect the live schema and audit log before any retry. Committed
changes require a separate recovery plan.

### Deployment History and drift checks

Before enabling deployment on this version, back up the application database.
Apply [001_er_deployment_history.sql](backend/migrations/001_er_deployment_history.sql)
to the PostgreSQL database used by the backend. Use the application owner and
the same search path as the backend so the existing `audit_events` table is
visible. For example, from the repository root with a configured psql service:

```sh
psql "service=from_the_top" -v ON_ERROR_STOP=1 -f backend/migrations/001_er_deployment_history.sql
```

Replace the example service name with your PostgreSQL connection profile.
This SQL file is separate from the Neo4j migration runner. It creates the
protected `er_operations.deployment_history` table and indexes and imports
available older audit summaries. Reapplying it does not duplicate those rows.
Restart the backend after installation. No additional role grant is required
beyond the deployment permissions, including `erd:deploy`.

In **ER Designer → Deployment History**, search by model, user, database or
schema. Filter the latest results by outcome. Open **Details** for read-only
SQL, elapsed time before commit, actor, target and model revision. A failed
attempt lists statements submitted up to the failure. An uncertain result
requires verification before retrying. Older audit records have no SQL,
duration or catalog snapshot. History remains available after model deletion.

**Check schema drift** reads the live catalog and compares it with the last
successful deployment to that database and schema, even when viewing an
older run or another model. It compares ordinary and partitioned parent
tables, columns, defaults, keys, checks and foreign keys. It excludes row
data, standalone indexes, views, triggers, child partitions and grants.
Renames appear as removals and additions. Missing baselines and incomplete
access are reported explicitly. This check never applies changes.

Successful deployments require their history record and post-change schema
snapshot to commit with the DDL. Failure logging is best effort after rollback.
Protect the history table and its backups like the schema itself. SQL and
catalog definitions can contain sensitive default values. No automatic
retention cleanup runs.

### Import from Domain Designer

In **ER Designer → Import Domain**, choose a project and optionally limit it to
one bounded context. Review the proposed tables and relationships, give the
diagram an unused name and choose **Create ER model**. This saves an independent
copy. Changes in either designer do not synchronize. Access requires
`erd:read`, `erd:create`, `erd:import` and `designer:read`.

Each entity needs one scalar identifier. Explicit entity references become
foreign keys using the referenced identifier type. Unique references are
one-to-one. Aggregate membership alone creates no foreign keys. Referenced
value objects expand into prefixed columns, with optional parents making
their child columns nullable. Review warnings about multi-column uniqueness.
Standalone value objects, commands, rules and events do not create tables.

String and Enum map to TEXT, Decimal to NUMERIC and DateTime to TIMESTAMPTZ.
Integer, Boolean, Date and UUID use their corresponding PostgreSQL types.
Enum choices are documented in the data dictionary without a SQL constraint.
Resolve missing keys, duplicate names, invalid defaults or circular value
objects in Domain Designer before importing. Documentation longer than 1,000
characters is shortened with a warning.

### ER Designer model backups

Use **Export Model** to save the selected diagram as versioned JSON or **Export All**
to download a ZIP with one JSON file per loaded model. Reload first to include
recent changes by other users. Backups contain the current diagram, positions,
keys, relationships, defaults and documentation. Review defaults and descriptions
for sensitive information before sharing. Version history and database rows are excluded.

With create and import permissions, choose **Import Model** and select one JSON
file (extract it first for ZIP backups). Review the diagram, choose an unused
name and select **Import as new model**. **Duplicate** requires create permission
and copies the selected revision directly. Both operations start a new history.

### Generate an application from both designers

With `erd:read` and `designer:read`, open **ER Designer → Code → Generate
Application**. Select a domain project, optionally choose a bounded context,
and enter an application name. Use a saved ER model created with **Import
Domain** or choose **Derive from domain (temporary)** to preview a schema
without saving it. You need an open ER model to reach the Code view.

The generator checks the selected schema against the domain mapping. Matching
uses table and column names, PostgreSQL types, nullability, defaults, keys
and relationships. Layout and diagram identifiers can differ. Resolve
structural differences before downloading. Expand each entity to inspect
embedded field paths and referenced keys. Neither source model is updated.

**Download Application ZIP** includes one React, Express and PostgreSQL project.
Open its README for installation instructions. Run `npm install` and
`npm run build` in the extracted directory. With mapping tests enabled,
`npm test` checks entity conversion and insert calls with mock repositories.
No database is required for these tests.

- `application/mappings` supplies typed row conversions, reference resolvers
  and repository insert helpers. Callers provide entity lookups when reading
  foreign keys. The generated API uses the mappings to validate enum inputs.
- `documentation/mappings.json` records field paths and implementation tasks.
  `documentation/domain.json` describes the selected domain and its links.
- Optional commands, behaviors, business rules and event handlers are
  scaffolding. Their unimplemented methods throw until you supply the logic.
  Generated CRUD routes operate independently of command handlers.
- Review descriptions, column defaults and model names before sharing. The
  ZIP includes no application records or environment credentials.

### ER Designer project export

Open a model and select **Code → Live Preview** to try the generated React pages
with temporary sample records. Switching tables keeps edits. Reset or close the
preview to discard them. Defaults, constraints and sorting are simulated.
Many-to-many junctions are generated in SQL only.

**Download Project ZIP** exports the schema, documented model, OpenAPI specs,
shared types, React frontend and local Express server. Resolve project errors
first. Review schema defaults and descriptions for sensitive text before sharing.
No database records, preview data or environment files with credentials are copied.
Follow the extracted README to configure a fresh PostgreSQL database and local
password. The server starts read-only and is intended for local development.

## Sculpture Designer

Apply Neo4j migration V025 with `npm run migrate:neo4j`. The admin role receives
`sculpture:read` initially. Sign in again and open Sculpture Designer at `/page10`.

The regular icosahedron starts at a 100 mm edge length. Switch to a tetrahedron,
cube, octahedron or dodecahedron to keep the edge length and clear selection.
Change either edge length or circumscribed diameter in millimeters. Surface area
and enclosed volume describe the assembled solid. Exploded view separates the
panels for inspection. Select a panel and check Isolate selected for a face-on
view. Escape returns to the assembly. Changing the size updates
measurements while keeping the model framed. Drag to orbit, right-drag to pan,
and scroll to zoom. Fit view keeps the viewing direction. Reset camera restores it.
Toggle surfaces, edges and panel IDs independently. Click a panel or edge, or
use the Inspect selector. Follow adjacent panel IDs to explore the topology.
Escape clears selection. The fold from flat equals 180° minus the interior
dihedral angle. Mountain folds are viewed from outside.

### Shared sculpture library

Run `npm run migrate:neo4j` through V026 and restart the backend. Sign in again
to refresh permissions. All readers share the library. Admin initially receives
`sculpture:create`, `sculpture:update` and `sculpture:delete`. Assign grants in
Access Control as needed alongside `sculpture:read`.

Save records a named configuration, optional notes, generator version and
display preferences in Neo4j. Geometry regenerates on open. Camera, selection
and isolation are temporary. Save As creates a design from current edits.
Duplicate copies the saved revision under another name. Open lists designs
by last modification and supports searching names, notes and solid types.
Revisions prevent overwriting or deleting another editor's newer changes.
Use Save As to retain conflicting edits before reopening. Save before leaving
the page. There is no autosave, historical restore or undo for deletion.

### Importing OBJ and GLB sculptures

Use **Import** to drop or browse for a local file up to 25 MB. The browser reads
geometry only. OBJ defaults to millimeters and GLB to meters. Choose source units,
optionally center and merge identical positions, then check dimensions and the
validation report. Target height uses Y, falling back to longest span for zero
height. The workspace resizes uniformly by longest dimension. New imports stay
unsaved until you use Save or Save As.

- OBJ supports polygon faces, including negative indices. Polygons become triangles.
- GLB supports self-contained glTF 2.0 static triangle lists with float positions,
  optional indices and node transforms. External resources, animation, skinning,
  sparse accessors, compression and extension-dependent geometry are unsupported.
- Sources support 100,000 triangles and 300,000 referenced vertices. Working
  and saved geometry is limited to 10,000 triangles and 30,000 vertices. The longest
  dimension must be 0.01–1,000,000 mm. Source materials and textures are ignored.
- Boundary edges have no fold. Open surfaces can be inspected without volume.
  Repair duplicate, degenerate, inconsistently wound or non-manifold triangles
  before importing. Validation does not check self-intersections or nested shells.
- Saved imports use geometry version 2 with indexed millimeter coordinates,
  filename, settings and display preferences. The original file is never uploaded.
  Sculpture writes accept up to 4 MB of JSON. Version 1 solids remain compatible.
  Restart the backend after updating. No database migration is needed.

### Mesh simplification

Choose a target panel count and relative error tolerance for an imported mesh.
Preserve boundaries locks open edges. Use **Preview simplification** to run the
bundled Meshopt simplifier in a browser worker and compare the result with the
source. Estimated error is relative to the longest dimension, not a guaranteed
distance bound. Topology checks do not detect self-intersections. The requested
count may be unreachable. Increase tolerance or adjust the target if necessary.

**Apply** accepts the preview. Cancel leaves the working design unchanged.
For sources above 10,000 triangles, apply a reduction during import. The full
source stays in memory for new previews while the design remains open. Reset
can restore a source within the working limit. Save stores accepted triangles,
settings, counts and estimated error. Reopening starts from the saved geometry.
Reimport the file to recover a higher resolution source after leaving the design.

### Tessellation

Set Frequency from 1 to 4. At 1 the original polygons remain intact. At higher
frequencies each triangle becomes frequency squared triangles. Square and
pentagonal panels first split around their center into four or five triangles.
Flat preserves the original planes, area and volume. Spherical projects vertices
onto the original circumsphere while keeping each physical panel planar.
The edge input controls the base solid. The summary shows actual edge lengths.
Select a triangle to find its original panel. Reset tessellation restores the
base polygons at the current size. Above 100 panels only the selected panel ID
is shown when labels are enabled.

## ER Designer

Run `npm run migrate:neo4j` and sign in again. Migration V021 grants admin
access to /page9 and adds a shared Customer ordering example. Assign
`erd:read` for viewing and add `erd:create`, `erd:update` or `erd:delete`
for the corresponding actions. Models are shared across authorized users.

Create a model, add tables and columns, then drag from a primary or unique
key to a matching target column. One-to-one implies a unique foreign key.
Many-to-many represents a conceptual link between keys. It creates no join
table. Click a column or relationship to edit it. Remove links before
deleting connected columns or tables. Drag table headers or use Auto layout.
Changes save to versioned Neo4j ERModel documents (90 KB per diagram).
Reload after a concurrent edit.

### Generate TypeScript

In **ER Designer → Code**, select a table, review the generated types
and warnings, then copy or download its standalone `.types.ts` file.
Generation runs locally for readers. No source files or database objects
are changed. Column names retain their original spelling and punctuation.
Table names become TypeScript identifiers, with numeric suffixes for
collisions. Descriptions and business definitions become JSDoc comments.

For a table called Orders the file exposes three shapes.

- `OrdersRow` includes all columns. Nullable values include `null`.
- `CreateOrders` makes nullable, serial and explicitly defaulted fields
  optional. A primary key without a recorded default remains required.
- `UpdateOrders` makes fields optional and excludes all primary key columns.

The generator describes JSON transport values. Dates, timestamps, UUIDs,
text, exact decimals and 64-bit integers use strings. Smaller integers
and floating-point values use numbers. Booleans use boolean and JSON/JSONB
use a recursive JSON type. Unsupported types use `unknown` with a warning.
Review defaults omitted during live import before using create types.
These declarations perform no runtime validation or value conversion.

### Generate PostgreSQL repositories

In **ER Designer → Code**, select **Repositories**. Download a table's
`.repository.ts` and its matching `.types.ts` from **TypeScript Types**.
Place both in the same directory and compile them together. The generated
type-only import uses a .js extension for Node-compatible TypeScript builds.
Generation runs in the browser and executes no database queries.

Pass an existing node-postgres pool or client to a repository. For a
transaction, import one generated `withTransaction` helper and pass the
callback's client to all participating repositories. For example, with
the Customer ordering model and an existing pool and customer ID:

```ts
import { CustomersRepository, withTransaction } from './Customers.repository.js'
import { OrdersRepository } from './Orders.repository.js'

const orders = await withTransaction(pool, async client => {
  const customers = new CustomersRepository(client)
  if (!await customers.exists(customerId)) return []
  return new OrdersRepository(client).findByCustomerId(customerId, 50, 0)
})
```

- `findAll(limit, offset)` and foreign-key lookups default to 50 rows,
  accept limits of 1–1,000 and use primary-key order when available.
- `create` returns the inserted row. Omitted or undefined fields use
  PostgreSQL defaults. Explicit null values remain null.
- `findById` and `update` return a row or null. `exists` and `delete`
  return booleans. Pass a scalar for a single key and an object containing
  every primary key field for a composite key. Key fields cannot be updated.
- Tables without primary keys omit key-based operations. Key-only tables
  omit updates. Model a junction table for many-to-many lookups.
- The generated code binds values and restricts write fields to modeled
  columns. Review unknown types and verify deployed keys, search path,
  date formatting and access controls before integrating. Use trusted
  schema names and enforce authorization and input validation in the caller.

### Generate REST APIs and OpenAPI specifications

Under **ER Designer → Code**, choose **REST APIs** or **OpenAPI**.
Download the selected table's `.api.ts`, `.repository.ts` and `.types.ts`
together, regenerating older repositories to include filtering and sorting.
Each `.openapi.json` is a standalone OpenAPI 3.1 document. Generation is
local and registers no endpoints or permissions.

The generated adapter takes an Express router with JSON parsing, a repository,
and authentication and authorization middleware. For example, in a separate
TypeScript service with an existing pool and middleware:

```ts
import { registerOrdersApi } from './Orders.api.js'
import { OrdersRepository } from './Orders.repository.js'

registerOrdersApi(router, new OrdersRepository(pool), {
  requireAuthentication,
  requirePermission,
  updateFields: ['total', 'order_date'],
})
```

Review routes and access rules before mounting. The example uses
`/api/orders`, `/api/orders/:id` and `/api/orders/by-customer/:id`.
Composite keys use `/key/:key1/:key2` in modeled column order.
Keyless models omit item routes. GET requires `orders:read`, POST
`orders:create`, PATCH `orders:update` and DELETE `orders:delete`.
Grant permissions separately through the host application's migration
process. Avoid overlapping existing routes or grants. Keep generated
CRUD away from administrative tables and sensitive fields. Reads return
all modeled columns. Apply row-level authorization in the host service.

Use `?limit=25&offset=0&filter=active&value=true&sort=id&direction=desc`
on collection GET routes for an exact match and ordered pagination on
applicable fields. Relationship GET routes accept limit and offset.
Unknown write fields, empty patches and primary-key updates are rejected.
Optional `createFields` and `updateFields` restrict writes further. Align
the exported specification with host-specific restrictions, cookie name
and authentication errors before publishing. Configure JSON body limits,
CSRF protection, audit logging and validation for domain-specific rules
in the integrating application.

### Generate React pages

Open **ER Designer → Code → React Frontend**. Select a table and save
its **Page**, **Form** and **API client** files alongside the matching
**TypeScript Types** file. For Orders these are `OrdersPage.tsx`,
`OrdersForm.tsx`, `OrdersApi.ts` and `Orders.types.ts`. The browser
only previews and exports the code. No generated routes or pages are
installed automatically.

Use React with the automatic JSX runtime and TypeScript targeting ES2022.
Include the generated TSX files in Tailwind's source scan. Register the
matching Phase 7C API on the same origin and supply the signed-in user's
permissions, for example:

```tsx
import OrdersPage from './OrdersPage.js'

export function Orders({ permissions }: { permissions: string[] }) {
  return <OrdersPage permissions={permissions} />
}
```

The list searches the current page locally. Exact-match filters, sortable
columns and pagination use the API. Edit fetches the latest record and
sends only changed fields. The form distinguishes null, explicit values
and database defaults. Zoned timestamps are edited in UTC. Decimal and
big integer inputs retain string transport values.

Relationship dropdowns load 100 options at a time when the user has read
access to the parent API. Otherwise the form accepts manual key entry.
Ambiguous references require manual values. Keyless tables have no edit
or delete controls. UI permissions complement server authorization. Review
field access and sensitive columns, and adapt the same-origin fetch client
to any host-specific CSRF, session refresh or URL requirements.

### Data dictionary and documentation

Use **Dictionary** to search names, data types, descriptions, business
definitions and relationships. Filter by table or key and click a heading
to sort. **Export CSV** saves only the visible rows in their current order.
Coverage measures the share of tables and columns with a description or
business definition. A composite primary key counts once per table.

With update access, click a table or column name to edit it. Use
**Documentation → Edit descriptions** for the model overview, tables
and relationships. Each text field accepts up to 1,000 characters within
the existing 90 KB model limit. These fields are shared, versioned and
restored with the diagram. Keep sensitive information out of descriptions.

Readers can download the complete report as HTML or Markdown, or use
**Print / Save PDF** and select the browser's PDF destination. The report
includes the revision, statistics, constraints, relationships and validation
findings. SQL import and export do not transfer documentation.

### Version history

Migration V023 records the current state of each existing model as its first
available version. Earlier revisions cannot be reconstructed. Subsequent saves
record the diagram, username, timestamp and change summary in the same
transaction. Consecutive layout saves by one user within five minutes of the
previous layout save share the newest entry, so revision numbers can skip.

Choose **History** to view versions. Use **New snapshot** to preserve the
current model with a name and optional notes. Select a version to preview
changes from the current diagram or choose another starting version.
**Duplicate** creates an independent model. **Restore version** requires
confirmation and saves the historical name, schema and positions as a new
revision, keeping the previous revision available. Reload after conflicts.

History and notes are visible to model readers. Snapshot and restore require
update access. Restoring added or removed elements also requires the relevant
create or delete grant. Copying requires create access. Deleting a model
permanently removes all its versions, including named snapshots.

### Import a schema

Migration V022 grants admin `erd:import`. Sign in again after migration.
Other roles need `erd:read`, `erd:create` and `erd:import` together.
Choose **Import SQL**, name the model, select a source and review
**Preview**. **Import model** creates a separate shared diagram.
Review names and literal defaults for sensitive information before sharing.

- Paste PostgreSQL DDL or select a .sql file up to 250 KB. The browser
  parses CREATE TABLE, inline and table constraints, ALTER TABLE ADD COLUMN,
  ADD CONSTRAINT and selected column alterations. The original script stays
  local. Use schema-only SQL. Unsupported syntax can prevent parsing.
  Other parsed statement types are skipped with warnings.
- Choose **PostgreSQL** for the configured application database. Select a
  schema and up to 200 tables. Catalog queries read metadata for accessible
  tables only. Row data and default expressions are excluded.

Schema qualifiers are removed. Composite foreign keys, external references,
multi-column unique constraints, CHECK rules and referential actions are
not modeled. Unsupported types such as JSONB may be preserved for editing
but block SQL generation until changed to supported types.

### Compare schemas and preview migrations

Open the desired diagram, choose **Compare**, then select a saved model,
a PostgreSQL DDL file or pasted script, or a live PostgreSQL schema.
Live comparison uses the same permissions and catalog limits as import.
It reads all visible tables in the selected schema. Review the comparison
direction before exporting. Names are matched exactly. Layout and internal
IDs are ignored. Saved models are compared as loaded on the page.

Select **Show differences** to review changes. Risky changes are unchecked
by default. Select each one separately, then choose **Preview migration**
to copy or download a transactional SQL script. Nothing is executed.
Unqualified scripts and saved models use the destination search path.
Live and consistently schema-qualified SQL inputs produce qualified names.

Review partial migrations for dependencies, conversions and backfills.
Whole-table drops, key replacements, possible column renames, conceptual
many-to-many changes and unknown constraint names require manual review.
Constraint drops require a known name from the catalog or input script.
Live default expressions are not read. The comparison covers modeled
features only and inherits the import limitations above. Test scripts on
a disposable database before applying them.

### Validate and export

Use **Validate** to inspect a model and click a table name to focus it.
**Generate SQL** checks the model before opening a PostgreSQL preview.
Errors block export. Warnings flag missing primary keys, possible unlinked
`_id` fields and junction tables. Copy or download the script for review.
The designer never executes imported or generated SQL. Many-to-many links generate junction tables
only in the export. Foreign keys are added after base tables to allow cycles.

Supported types include TEXT, VARCHAR(n), UUID, BOOLEAN, SMALLINT, INTEGER,
BIGINT, NUMERIC/DECIMAL(p,s), DATE, TIMESTAMP and TIMESTAMPTZ. Enter text
defaults without surrounding quotes. Use ISO dates, true/false, numeric
literals, CURRENT_DATE, CURRENT_TIMESTAMP, now() or gen_random_uuid() as
appropriate. Other expressions are unsupported.

## Architecture

- **Frontend:** React 19, TypeScript, Vite, React Router, Tailwind CSS, and
  shadcn/Radix-style UI components.
- **Backend:** Express 5 in `backend/server.js`.
- **Authentication:** Server-managed `HttpOnly` session cookie with a
  15-minute sliding inactivity timeout.
- **Database:** Neo4j accessed through `neo4j-driver`.
- **Sessions:** PostgreSQL-backed session records with a 15-minute sliding
  expiration.
- **Authorization:** `admin`, `manager`, `user` and `auditor` roles with migration-managed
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
- `V010__Establish_granular_permissions.cypher` seeds the permission catalog,
  expands legacy grants and protects access to administration.
- `V011__Add_manager_and_auditor_roles.cypher` provisions the two roles and
  their grants in one statement. It does not assign roles or modify users.
- `V012__Add_session_permissions.cypher` grants session listing and revocation
  to administrators. Deploy the matching API and frontend together. Version
  12 sessions use new management references, so everyone must sign in again.

- `V013__Add_page4_permission.cypher` adds Page 4 for admin, manager and user.
- `V014__Add_page5_permission.cypher` adds Page 5 for admin, manager and user.
- `V015__Add_page6_permission.cypher` adds Checkers for admin, manager and user.
- `V016__Add_page7_permission.cypher` adds Solitaire for admin, manager and user.
- `V017__Add_domain_designer.cypher` creates model constraints and grants Domain Designer permissions to admin.
- `V018__Extend_domain_designer.cypher` limits each aggregate to one root and indexes parent and type references.
- `V019__Add_domain_behavior.cypher` indexes custom parameter type references.
- `V020__Add_domain_diagrams.cypher` makes card positions unique per model and view and indexes layouts by project.

Deploy the pending migrations with the matching API and frontend. Stop older API instances,
back up Neo4j, run `npm run migrate:neo4j` with the deployment environment,
then start the updated application. Existing sessions require a new login.
Verify that a non-demo administrator can sign in before resuming traffic.
The migration runner records completion after all statements succeed.
V011 requires the V010 permission catalog. If either role name already
belongs to a custom role, or a required permission is missing or duplicated,
the migration returns no target and the runner stops. Review conflicts before
deployment and resolve them through a migration. The current runner reports
a missing configured user for any empty migration target, including V011.

Use migrations for schema, bootstrap roles and permission definitions.
Authenticated APIs handle runtime user accounts, role assignments and
custom roles.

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
| `/` | `home:read` | 3D cube page |
| `/page2` | `page2:read` | API demo. The directory also requires `users:read`. |
| `/page3` | `page3:read` | 3D cube page |
| `/page4` | `page4:read` | Page 4 with an empty content card |
| `/page5` | `demo` with `page5:read` | Blackjack against a computer dealer. Virtual chips and stats reset on leaving the page. |
| `/page6` | `page6:read` | Checkers against the computer with Easy, Medium and Hard levels. Leaving the page resets the game. |
| `/page7` | `page7:read` | Draw-one Klondike Solitaire with unlimited redeals, hints and undo. Leaving the page resets the game. |
| `/page8` | `designer:read` | Domain Designer project hierarchy and model details |
| `/access-control` | Any of `users:read`, `roles:read`, `audit:read`, `sessions:read` | Each grant enables its own section. |
| `/starter` | Authenticated | Original starter page |

The sidebar and route guards share the ordered page definitions in
`src/permissions.ts`. Grants apply equally to built-in and custom roles.
After login the app returns to an authorized requested URL or the first
permitted sidebar page. Direct visits to restricted pages show Access Denied.
If no sidebar pages are available, the user can still log out.
The standalone starter demo remains available to signed-in users by URL.
Unknown authenticated routes display the protected 404 page.

## Domain Designer

Apply migrations through V020, restart the backend and sign back in to load new grants.
Open **Domain Designer** after Solitaire. Choose **New project**, add a Core,
Supporting or Generic domain, then add bounded contexts to it. Use one line
per responsibility. Select a record in the hierarchy to edit or delete it.

Add aggregates and value objects inside a bounded context. The first entity
in an aggregate becomes its root. Edit a different entity to transfer that
role. An empty aggregate is a draft. Choose a replacement before deleting a
root that has siblings.

Select an entity or value object to manage its attributes. Entity identifiers
are required and unique. Value objects have no identifiers. Choose String,
Integer, Decimal, Boolean, Date, DateTime, UUID or Enum for scalar fields.
Enter comma-separated Enum values and an optional matching default. Custom
fields reference an entity or value object in the same bounded context and
have no default. For example, a Checkers Move can use Position for both
its from and to attributes.

Under an aggregate, create business rules and domain events, then add a
behavior. Select the entities it operates on, the rules that govern it and
the events it can emit. Create a command and select the behaviors it invokes.
Use **Edit** on the source to change these links. Follow relationships in
either direction from the details pane. Links stay within one aggregate.

Commands, behaviors and events support typed input and output parameters.
For example, MovePiece can invoke ValidateMove, which takes a Move and
returns a Boolean. These definitions document behavior and do not execute
game logic. Remove incoming links before deleting a referenced record.

### Diagrams

Switch from **Hierarchy** to **Domain Model** for ownership and typed references,
**Behavior Flow** for commands and their effects, or **Context Map** for
dependencies across bounded contexts in one project. Click a card to inspect
its properties. To propose a relationship, drag a blue handle to a compatible
target, check the selections in the source editor and save. To remove a link,
edit the source and clear the corresponding checkbox. A context dependency
points from the dependent context to the context it needs.

Drag cards to reposition them. Use the minimap or controls to navigate,
toggle type filters, and use the chevron on an aggregate to hide its children.
**Auto arrange** uses Dagre to arrange visible cards. **Save layout** shares
positions for the current project and view. Save before switching views or
projects. Filters, zoom and collapsed states are temporary. Readers can
explore and rearrange cards locally. Saving requires `designer:update`.

The workspace is shared across users with access. Grants apply to all projects.
Names are unique among siblings after trimming and case normalization.
Remove children and references from custom attributes before deleting a model.
Refresh the page to see changes made by other users. Model changes are audited
by record ID and kind without storing model descriptions in the audit log.

### Validation

Open **Validation** to check the selected project's loaded records. The
report recalculates after edits. **Validate** reruns the checks locally.
Refresh the page to include changes made by other users.

- **Errors** cover invalid ownership, aggregate roots, field definitions,
  identifier placement and relationships outside the allowed scope.
- **Warnings** flag empty aggregates, entities without identifiers,
  commands without behaviors, behaviors without entities, unused rules,
  events without producers and circular context dependencies.
- **Suggestions** flag missing descriptions and recommend camelCase for
  fields and PascalCase for model types, commands, behaviors, rules and events.

Model health is the percentage of project records with no errors or warnings,
rounded down. Each affected record counts once. Suggestions do not lower the
score. The score covers these checks only and does not certify business logic.

Filter by severity and choose **Go to item** to open the hierarchy. Fields
open on their owner. Users with `designer:update` can also select **Edit**.
Validation never changes records automatically.

### Documentation

Choose a project and open **Documentation** to generate a specification from
the records currently loaded in Domain Designer. Readers can use this view.
Refresh the page to include another user's recent edits. The generation time
records when this view was built. No snapshots are stored.

Use search to find names, definitions, related records and fields. Select a
result or a cross-reference to jump to a definition. Search changes the list
of results, and exports always include the full selected project. Command
entries derive possible events and rules from their linked behaviors.
Diagrams use the Phase 4 graph with automatic placement for print.

- **Print / PDF** opens the browser print dialog. Choose **Save as PDF** for a PDF file.
- **Word** creates an editable DOCX with tables and embedded diagram images.
- **Markdown** includes internal links and text lists of diagram relationships.
- **HTML** saves a standalone document with embedded styles and SVG diagrams.
- **JSON** includes the generation time, project ID and model records with their links.

### Generate Code

Open **Generate Code** to preview TypeScript for the selected project's
loaded records. Project readers can copy the selected file, download it or
download the full ZIP. Generation runs in the browser and never writes to
the application or database. **Review validation** shows issues. Errors block
generation. Warnings and suggestions allow generation. Add an entity, value
object, command, behavior, rule or domain event to produce files.

The ZIP contains a README, a strict TypeScript configuration and a domain
folder with aggregate roots, other entities, value objects and behavioral
definitions. Each root appears once. For domain-only downloads, extract the ZIP and run
`tsc -p tsconfig.json` with TypeScript
5 or later. Constructors accept a single object of named properties when
attributes exist. Names are normalized for TypeScript and file paths.
Collisions use numeric suffixes. Custom references use type-only imports.

Identifiers are readonly. Value objects freeze their own properties and
defensively copy dates. Entity references remain mutable. Integer and
Decimal map to JavaScript numbers, UUID to string, Date and DateTime to
Date, and Enum to a string literal union. The generated classes describe
data structures. They do not implement business logic, runtime input
validation, uniqueness checks or persistence.

Commands and behaviors use separate input and output definitions. A command
class carries the inputs. A behavior with inputs has a `$Input` class.
Operations with outputs return a named `$Result` class. Events carry all
parameters as a frozen payload with an identifying `$event` field.

The application folder contains a handler for each command and event.
Command handlers receive linked behaviors. Behaviors accept their modeled
entities, rule interfaces and an event callback when applicable. The model
does not define execution order, data mappings or rule predicates. Search
for `TODO` in the generated files to implement these decisions. Calling an
unfinished handler, behavior or rule raises an error.

#### Optional standalone backend

The full backend is selected by default. Clear **Backend configuration**
for a domain-only download. **Commands and behaviors** controls operation
classes and command routes. **Backend tests** enables Express, repositories,
migrations and configuration. Clearing a prerequisite removes dependent files.

Extract into a fresh directory and use Node.js 22.9 or later. Run
`npm install`, then `npm test` for a TypeScript build and Supertest checks
with mocked database calls. Use `npm run build` when tests are excluded.
No generated code runs on the Designer server.

Integrate authentication and permission checks in the exported
`api/middleware/authorize.ts`. Access is denied by default. See the generated
README for routes and permission names. Each aggregate root gets CRUD routes.
Send the modeled fields as JSON. Responses include a server-assigned UUID
and a data snapshot. Lists return at most 100 records. PUT preserves modeled
identifiers. Unique constraints cover root fields only. Valid authorized
commands return HTTP 501 until connected to their handlers.

For a new deployment configure a dedicated Neo4j database in the extracted
project's local `.env`. Review the generated Cypher, run `npm run migrate`
explicitly, then `npm start` for the loopback server. Keep applied migration
files unchanged. A new export produces a fresh baseline and does not compute
incremental schema changes.

#### Generated React frontend

**React frontend** adds a separate React and TypeScript project under
`frontend/` and includes the Express API and its prerequisites. **Tailwind
styling** adds the Tailwind Vite plugin. Clearing it keeps a plain CSS layout.
**Frontend tests** adds Vitest, jsdom and Testing Library with mocked API
responses. Clearing the frontend option also clears both of these options.

Use Node.js 22.13 or newer. From the extracted project's `frontend/` folder
run `npm install` and `npm run dev`. Run `npm test` when frontend tests
are included and `npm run build` to create `frontend/dist/`. The Vite dev
server proxies `/api` to `http://127.0.0.1:3000` by default. Set the
`API_TARGET` environment variable before starting Vite to change it.
For production serve the frontend and API on the same origin.

The dashboard links to aggregate root collections and commands. Search
filters the loaded list of up to 100 records. Forms preserve identifiers
during edits and use nested controls for custom types. Generated screens
use the backend's existing access checks. Configure authentication before
using protected operations. Command forms report HTTP 501 until handlers
are implemented. These screens manage model data and do not generate
gameplay or domain-specific workflows.

### Live Preview

Choose a project and open **Live Preview** to try its management screens
without installing the exported app. The preview uses the generated React
templates, their plain CSS layout and a separate in-memory data service.
Vite compiles the templates. Project content is supplied as data at runtime.

The dashboard lists aggregate roots and commands. Each collection starts
with up to three sample records, depending on its field constraints. Try
search, creation, edits and deletion. Command submissions simulate success
and do not run business logic. No preview changes are sent to the API,
saved in Neo4j or included in exports.

Desktop uses the available width. Tablet uses 768 pixels and Mobile uses
390 pixels. Switching sizes or entering full screen keeps the current
records. **Reset sample data** returns to the dashboard. Leaving the view
or switching projects also discards temporary changes. Reopen the preview
after editing the model to see the updated screens. Validation errors must
be resolved first.

## API endpoints

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/login` | Public | Create a session |
| `GET /api/session` | Authenticated | Read and refresh the current session |
| `GET /api/session?check=1` | Authenticated | Check validity without extending the expiration |
| `GET /api/sessions` | `sessions:read` | List active sessions and identify the current one |
| `DELETE /api/sessions/:reference` | `sessions:revoke` | Revoke one session by its public reference |
| `DELETE /api/sessions/user/:username` | `sessions:revoke` | Sign out a user on every device |
| `POST /api/logout` | Public | Invalidate the current session |
| `GET /api/hello` | Authenticated | Return a sample response |
| `GET /api/domain-designer` | `designer:read` | List all models including attributes |
| `GET /api/domain-designer/layouts/:projectId/:view` | `designer:read` | Read positions for domain, flow or contexts |
| `PUT /api/domain-designer/layouts/:projectId/:view` | Read + `designer:update` | Save project card positions atomically |
| `POST /api/domain-designer` | Read + `designer:create` | Create a model under a valid parent or a top-level project |
| `PUT /api/domain-designer/:id` | Read + `designer:update` | Replace the editable fields of a model |
| `DELETE /api/domain-designer/:id` | Read + `designer:delete` | Delete a model without children |
| `GET /api/users` | `users:read` | Read Neo4j users |
| `GET /api/users/manage` | `users:read` | Read users and assigned roles |
| `POST /api/users/manage` | `users:create` | Create a user. Non-default roles also require `users:assign-role` |
| `PATCH /api/users/manage/:username` | `users:update` plus field permissions | Change password, role, or disabled state |
| `GET /api/access-control` | `roles:read` | Read roles and permissions |
| `POST /api/access-control/roles` | `roles:manage` | Create a role with catalog grants |
| `PATCH /api/access-control/roles/:role` | `roles:manage` | Replace a role’s permissions |
| `DELETE /api/access-control/roles/:role` | `roles:manage` | Delete an unassigned role |
| `GET /api/audit-log` | `audit:read` | Read recent audit events |

The session is assigned its role and permissions from Neo4j. Password hashes
and salts are also read from Neo4j; plaintext passwords are never stored. The
backend stores session records in PostgreSQL. The `app_sessions` table is
created automatically when the backend connects. Audit events are stored in the
PostgreSQL `audit_events` table and exclude passwords. Production readiness
checks require PostgreSQL and Neo4j.

### Sessions and audit history

In **Access Control / Sessions**, administrators can refresh the list, check
sign-in and expiry times, and revoke one session or all sessions for a user.
Confirming a revocation that includes the current session signs you out.
Public references are independent of the private HTTP-only cookie value.
The list excludes expired sessions and sessions created before V012.

Activity refreshes are throttled to one request per 15 seconds. Passive checks
run every 30 seconds and when a tab becomes visible. These checks never renew
an idle session. The browser warns 20 seconds before the 15-minute timeout.
Tabs share activity and sign-out notifications using local storage without
storing credentials. If storage is blocked, tabs rely on the server checks.
Revocation takes effect on the server immediately. An open tab can take until
its next check or authenticated request to display the login page.

In **Access Control / Audit Log**, use **Apply** to search by account,
role or action and filter by event type and local date range. The end date
is inclusive. API filters are `search`, `type`, `from` (inclusive) and
`until` (exclusive). Supply UTC ISO timestamps with milliseconds. The UI
shows the latest 100 matches. API `limit` is capped at 200.

**Details** shows recorded actor, target, time, network peer IP, permission
changes, account roles and status, password reset flags and revocation counts
where available. Older records may lack some fields. Passwords, password
hashes, salts, cookie values and session references are excluded. The API
records the connecting peer, which may be a proxy. Persistence failures are
logged separately and cannot roll back an already committed Neo4j change.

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

### Built-in roles after V017

| Role | Default pages | Access Control |
| --- | --- | --- |
| `admin` | Home, Page 2, Page 3, Page 4, Checkers, Solitaire, Domain Designer | All sections and actions, including assigning built-in roles |
| `manager` | Home, Page 2, Page 3, Page 4, Checkers, Solitaire | View the user list, create standard users, reset their passwords and enable or disable their accounts |
| `user` | Home, Page 2, Page 3, Page 4, Checkers, Solitaire | None |
| `auditor` | Home | Read users, roles, permissions and audit events |

Blackjack requires both the exact username `demo` and the Page 5 role grant.
The backend filters that grant from login and session responses for everyone
else, including other administrators. Production rejects demo logins, so
Blackjack is unavailable there.

Administrators can assign the new roles from **Access Control / Users**
using **Create user** or **Manage**. An affected user signs in again after
a role change. All four built-in roles are protected from deletion.

The manager and auditor defaults are also their permission ceilings.
Administrators can remove and restore grants within those limits. Managers
cannot assign roles or edit accounts with no role or any role other than
`user`. Managers cannot manage roles or view the audit log. Auditors have
no write actions. The API enforces these restrictions on every request.

### Permission catalog

The standard catalog contains 22 grants after V017. Administrators must
retain the 11 user, role, audit and session grants.

| Grants | Effect |
| --- | --- |
| `home:read`, `page2:read`, `page3:read`, `page4:read`, `page5:read`, `page6:read`, `page7:read` | Seeded for admin, manager and user. Each controls its route and sidebar link, subject to the demo-only Blackjack restriction. |
| `designer:read`, `designer:create`, `designer:update`, `designer:delete` | Shared workspace access. Every write also requires read. Granted to admin by default and assignable to custom roles. |
| `users:read` | Read directory and account lists. |
| `users:create` | Create an account with the default user role. |
| `users:update` | Required for every user PATCH along with each applicable field permission. |
| `users:disable` | Change account status. |
| `users:reset-password` | Replace an existing password. |
| `users:assign-role` | Change role or select a non-default role during creation. |
| `roles:read`, `roles:manage` | Read roles and grants, or administer them, respectively. |
| `audit:read` | View the audit log independently of role access. |
| `sessions:read`, `sessions:revoke` | List and revoke sessions. Reserved for admin. |

V010 maps `users:manage` to all five user write grants,
`access-control:read` to role and audit reads, and `access-control:manage`
to role management. Separate read grants are needed to open the corresponding
administration sections. Existing custom grants can be retained or removed.
New assignments must use the standard catalog in `backend/permissions.js`.

In **Access Control / Roles & Permissions**, choose **Create role** or
**Edit**. Checkboxes group permissions by page access, user management,
role management, auditing and sessions. **Select all** and **Clear all** affect only
editable permissions. Required admin grants stay checked. Existing custom
grants appear in a separate group. Once removed and saved, they cannot be
added again through this dialog. Cancel discards unsaved changes.

The API checks permissions independently of the UI. Delegated administrators
can only manage or assign roles whose grants they already hold, and cannot
manage the admin, manager or auditor roles or accounts assigned to them. Management transactions acquire a shared serialization point by
writing to the admin role before checking live grants and counting distinct
active admins. The demo account does not count in production.
User updates invalidate that user's sessions. Role edits invalidate sessions
for the affected role.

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
- Authentication and user-management events are emitted as structured logs;
  passwords are never included.
- Production still requires operational PostgreSQL/Neo4j readiness checks and
  deployment-specific secret management.

## Sculpture Designer · Flat panels

Select a face in **3D Model** and choose **View flat panel**, or open **Flat Panels**
to search by panel or pattern ID. Drag to pan, scroll to zoom and use **Fit** to
reset the view. Toggle dimensions, IDs, angles, neighbors and the metric grid.

**Pattern Library** groups rotated copies by ordered chord lengths within
0.000001 mm. Asymmetric mirror images remain separate. Pattern codes are local
to the current geometry. Measurements use the accepted mesh, including any
accepted simplification. Material totals exclude waste and tabs. Perimeter
counts each panel boundary separately. These previews are for inspection only.

## Sculpture Designer · Assembly

Open **Assembly** to inspect a shared edge or select a panel to list its edges.
Filter the edge list by panel or edge ID, fold type and connected group. Groups
connect across shared edges. A shared vertex alone does not join two groups.
Blue indicates mountain, orange valley, green flat, red boundary and purple a
missing joint. The selected edge is yellow. Match the vertex IDs shown for
both panels. The signed fold is 180° minus the interior angle. On open meshes,
direction depends on face winding. Enable **Folds** in Flat Panels to see the
same measurements. This view does not calculate a fabrication sequence.

## Sculpture Designer · Joining tabs

In Flat Panels or Pattern Library, turn on **Generate tabs**. Each valid shared
edge defaults to its first panel. Select a green tab or choose a shared edge
to transfer it, remove it or override its dimensions. Defaults are 10 mm depth,
2 mm clearance at each end and 30° taper from the outward normal. Rectangular
tabs use zero taper. A dashed hinge replaces the corresponding cut segment.

Red edges indicate invalid tabs. Totals exclude invalid tabs and sheet waste.
Overlap checks apply to tabs on the same flat panel. They do not simulate folded
collisions. Bend compensation is optional.
Save the design to retain settings and assignments. Replacing its topology
resets the assignments. Older designs open with tabs disabled.

## Sculpture Designer · Material compensation

Under **Flat Panels**, enable **Generate tabs** and then **Material → Enable
compensation**. Select a profile and enter measured thickness and inside bend
radius in millimeters. Presets are starting estimates. Test a sample from the
same stock, especially with scored or corrugated cardboard. Set Correction to
the measured allowance minus the calculated allowance for a representative bend.
The correction applies to every non-flat bend, so check other angles separately.

Use Outside or Inside according to the virtual corner used for the flange
dimension. With absolute angle from flat A in radians, thickness T and inside
radius R, the allowance is A × (R + K × T) plus the correction. Inside and
outside setbacks are R × tan(A/2) and (R + T) × tan(A/2). The deduction is
twice the selected setback minus allowance. The tab extension loses the full
deduction and the fold moves inward by half. Negative deductions extend the tab.

Gray dashes show the original outline, black the compensated cuts and blue
dashes the adjusted folds. Visibility controls affect preview only. Material
estimates, SVG and print use the adjusted geometry while compensation is on.
Only owned joining tabs change. Flat seams and nominal panels stay unchanged.
The model does not simulate bend relief, tooling, springback or folded collisions.
Save the sculpture to keep the material settings. Older designs default to off.

## Sculpture Designer · Export & Print

Export one panel, a pattern with its quantity, all unique patterns or all panels.
Use **All panels** to retain individual matching edge IDs. SVG uses a continuous
millimeter canvas with a 1 mm border around each outline. Cut, fold and annotation
groups are separate. Invalid tabs block affected patterns.

Choose Letter, Legal, A4 or A3. Use the workspace print button and select the
matching paper, 100% scale, no additional margins and no browser headers or
footers. Measure the 25 mm square before cutting. Large patterns have 10 mm
overlap. Align the crosses and join the sheets before cutting. For more than
100 pages, navigate to each successive batch and print separately. Save as PDF
through the browser print dialog. Export preferences are saved with the design.

## Sculpture Designer · Internal angle-control gussets

Open **Gussets** and check **Generate gussets**. A 100 mm icosahedron starts
with 30 centered parts, one per convex edge. Choose **Isolate joint** to see
the two supporting faces. Click a gusset or search the list by edge ID.
Stations are measured from the first named vertex along the edge. **Automatic**
resets the selected station. Restore removed slots from the **Removed** list.
Save the design to retain settings and overrides. Replacing the topology clears
them. Earlier designs open with generation disabled.

The model surface represents the outer skin. Each contact face is offset inward
by the material thickness in Flat Panels, even with bend compensation off.
Gusset stock inherits that thickness unless overridden. Each side has 20 mm
contact by default. A truncated profile removes the tip by the specified
distance along each side, retaining the requested contact length. The default
end gap is 10 mm measured to the nearest stock face. Choose one to eight slots
per edge. Open boundaries and coplanar edges are skipped. Concave angles are
reported separately. Confirm the orientation of open meshes.

Use **Patterns** for quantities and **Issues** for fit problems. Red indicates
invalid geometry or overlap. Orange indicates possible interference with other
panel stock. Resolve or remove affected pieces before exporting them. The check
uses flat panel prisms and gusset stock. It does not model adhesive, folded
tabs, bend radii, assembly access or load capacity. Test fit a sample.

**Export & Print** offers one gusset, all gussets, unique profiles or a complete
set including the individual panels. A unique sheet identifies a representative
piece and its quantity. Use all copies for individual joint labels. Preview
measurements and print output use millimeters.

## Sculpture Designer · Internal ribs

Open **Ribs** and enable **Generate ribs**. A new frame starts with one horizontal
rib (XZ, positioned along Y) and one vertical rib (XY, along Z). Transverse ribs
use YZ and move along X. Choose up to 24 per orientation. Automatic positions
divide the model bounds evenly. Enter an absolute model coordinate in mm to
move an individual rib. **Automatic** clears the override. Restore removed ribs
from the inventory. Save the sculpture to retain these choices. Replacing its
topology clears the frame. Old designs open with ribs disabled.

**Solid** fills the section. **Ring** subtracts an opening with the specified
rim width. **Interlocking** forces automatic slots on solid profiles. Automatic
slots are also available for solid and ring sections. Two crossing pieces are
cut from opposing ends toward the midpoint of each shared span. Slot width
equals the mating stock thickness plus the total slot gap. For 1.5 mm stock
and a 0.2 mm gap this gives a 1.7 mm cut. Test a joint in the chosen stock
before cutting a full frame. Cutter kerf and springback are not simulated.

The outer skin uses the material thickness set in Flat Panels. The panel gap
is additional clearance. Disable **Use panel stock** for a separate rib gauge.
Use **Isolate rib** to hide the shell and other ribs. Red marks invalid parts
and orange flags possible gusset interference. Change positions to resolve
collisions, especially three-way crossings. Open or ambiguous sections,
disconnected loops, collapsed openings and unresolved collisions block export
of affected parts. The fit checks are geometric estimates. Check assembly
access, strength and adhesive clearances separately.

In **Export & Print**, select an individual rib, all ribs, unique rib patterns
or the complete fabrication set. A ring's inner contour is cut separately.
Required area excludes openings and slots. Pattern matching preserves drawing
orientation. SVG and print output use millimeters at actual size.
