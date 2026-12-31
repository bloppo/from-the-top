MATCH (admin:Role {name: 'admin'})
MERGE (permission:Permission {name: 'erd:deploy'})
MERGE (admin)-[:GRANTS]->(permission)
RETURN permission.name AS migrationTarget;
