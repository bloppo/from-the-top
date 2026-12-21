MATCH (user:USER {username: '{{PROVISIONED_USERNAME}}'})
SET user.passwordSalt = '{{PROVISIONED_PASSWORD_SALT}}',
    user.passwordHash = '{{PROVISIONED_PASSWORD_HASH}}',
    user.disabled = false,
    user.updatedAt = datetime()
RETURN user.username AS migrationTarget;
