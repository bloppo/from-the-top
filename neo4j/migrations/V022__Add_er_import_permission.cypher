MATCH (admin:Role {name: 'admin'})
MERGE (permission:Permission {name: 'erd:import'})
MERGE (admin)-[:GRANTS]->(permission)
RETURN permission.name AS migrationTarget;
