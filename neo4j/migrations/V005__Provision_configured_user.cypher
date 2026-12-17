MERGE (user:USER {username: '{{PROVISIONED_USERNAME}}'})
ON CREATE SET user.id = randomUUID()
SET user.passwordSalt = '{{PROVISIONED_PASSWORD_SALT}}',
    user.passwordHash = '{{PROVISIONED_PASSWORD_HASH}}'
WITH user
MATCH (role:Role {name: '{{PROVISIONED_ROLE}}'})
MERGE (user)-[:HAS_ROLE]->(role)
