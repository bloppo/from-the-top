MATCH (role:Role)
WHERE role.name IN ['admin', 'manager', 'user']
WITH collect(role) AS roles, count(DISTINCT role.name) AS names
WHERE names = 3 AND size(roles) = 3
MERGE (permission:Permission {name: 'page4:read'})
WITH roles, permission
UNWIND roles AS target
MERGE (target)-[:GRANTS]->(permission)
RETURN target.name AS migrationTarget;
