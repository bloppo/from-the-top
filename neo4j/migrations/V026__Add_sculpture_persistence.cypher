CREATE CONSTRAINT sculpture_design_id IF NOT EXISTS FOR (s:SculptureDesign) REQUIRE s.id IS UNIQUE;

CREATE CONSTRAINT sculpture_design_name IF NOT EXISTS FOR (s:SculptureDesign) REQUIRE s.nameKey IS UNIQUE;

MATCH (admin:Role {name: 'admin'})
UNWIND ['sculpture:create', 'sculpture:update', 'sculpture:delete'] AS grantName
MERGE (permission:Permission {name: grantName})
MERGE (admin)-[:GRANTS]->(permission)
RETURN permission.name AS migrationTarget;
