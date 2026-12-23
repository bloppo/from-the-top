MERGE (manageAccessControl:Permission {name: 'access-control:manage'})
WITH manageAccessControl
MATCH (admin:Role {name: 'admin'})
MERGE (admin)-[:GRANTS]->(manageAccessControl);
