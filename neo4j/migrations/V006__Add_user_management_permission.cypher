MERGE (manageUsers:Permission {name: 'users:manage'})
WITH manageUsers
MATCH (admin:Role {name: 'admin'})
MERGE (admin)-[:GRANTS]->(manageUsers);
