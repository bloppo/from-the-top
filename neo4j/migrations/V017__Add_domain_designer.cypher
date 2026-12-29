CREATE CONSTRAINT ddd_model_id IF NOT EXISTS
FOR (m:DDDModel) REQUIRE m.id IS UNIQUE;

CREATE CONSTRAINT ddd_sibling_name IF NOT EXISTS
FOR (m:DDDModel) REQUIRE (m.parentId, m.nameKey) IS UNIQUE;

MATCH (admin:Role {name: 'admin'})
UNWIND ['designer:read', 'designer:create', 'designer:update', 'designer:delete'] AS grantName
MERGE (permission:Permission {name: grantName})
MERGE (admin)-[:GRANTS]->(permission)
RETURN permission.name AS migrationTarget;
