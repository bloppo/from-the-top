MATCH (admin:Role {name: 'admin'})
UNWIND ['sessions:read', 'sessions:revoke'] AS name
MERGE (permission:Permission {name: name})
MERGE (admin)-[:GRANTS]->(permission)
RETURN DISTINCT admin.name AS migrationTarget;
