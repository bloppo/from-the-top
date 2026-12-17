MERGE (user:USER {username: 'demo'})
ON CREATE SET user.id = 'demo'
WITH user
MATCH (admin:Role {name: 'admin'})
MERGE (user)-[:HAS_ROLE]->(admin)
