MERGE (admin:Role {name: 'admin'})
WITH admin
UNWIND [
  'home:read', 'page2:read', 'page3:read',
  'users:read', 'users:create', 'users:update', 'users:disable',
  'users:reset-password', 'users:assign-role',
  'roles:read', 'roles:manage', 'audit:read'
] AS name
MERGE (permission:Permission {name: name})
MERGE (admin)-[:GRANTS]->(permission);

MERGE (role:Role {name: 'user'})
WITH role
UNWIND ['home:read', 'page2:read', 'page3:read'] AS name
MATCH (permission:Permission {name: name})
MERGE (role)-[:GRANTS]->(permission);

MATCH (role:Role)-[:GRANTS]->(old:Permission)
WITH role, CASE old.name
  WHEN 'users:manage' THEN ['users:create', 'users:update', 'users:disable', 'users:reset-password', 'users:assign-role']
  WHEN 'access-control:read' THEN ['roles:read', 'audit:read']
  WHEN 'access-control:manage' THEN ['roles:manage']
  ELSE []
END AS replacements
UNWIND replacements AS name
MATCH (permission:Permission {name: name})
MERGE (role)-[:GRANTS]->(permission);

MATCH (:Role)-[grant:GRANTS]->(old:Permission)
WHERE old.name IN ['users:manage', 'access-control:read', 'access-control:manage']
DELETE grant;
