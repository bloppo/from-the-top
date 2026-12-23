// Validate both names and the V010 catalog before writing either role.
// The runner requires a migrationTarget row. An empty result stops the migration.
WITH [
  {name: 'manager', grants: [
    'home:read', 'page2:read', 'page3:read',
    'users:read', 'users:create', 'users:update', 'users:disable', 'users:reset-password'
  ]},
  {name: 'auditor', grants: [
    'home:read', 'users:read', 'roles:read', 'audit:read'
  ]}
] AS definitions
OPTIONAL MATCH (existing:Role)
WHERE existing.name IN [definition IN definitions | definition.name]
WITH definitions, collect(existing) AS existingRoles
WHERE all(r IN existingRoles WHERE coalesce(r.provisionedBy, '') = 'V011')
  AND all(d IN definitions WHERE size([r IN existingRoles WHERE r.name = d.name]) <= 1)
MATCH (p:Permission)
WITH definitions, collect(p) AS catalog
WHERE all(d IN definitions WHERE all(grantName IN d.grants WHERE
  size([permission IN catalog WHERE permission.name = grantName]) = 1))
UNWIND definitions AS definition
MERGE (role:Role {name: definition.name})
ON CREATE SET role.provisionedBy = 'V011'
WITH role, definition, catalog
UNWIND [p IN catalog WHERE p.name IN definition.grants] AS permission
MERGE (role)-[:GRANTS]->(permission)
RETURN DISTINCT role.name AS migrationTarget;
