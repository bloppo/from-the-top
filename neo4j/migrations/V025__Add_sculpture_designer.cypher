MATCH (admin:Role {name: 'admin'})
MERGE (permission:Permission {name: 'sculpture:read'})
MERGE (admin)-[:GRANTS]->(permission)
RETURN permission.name AS migrationTarget;
