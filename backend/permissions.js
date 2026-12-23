const pagePermissions = ['home:read', 'page2:read', 'page3:read']
const requiredAdminPermissions = [
  'users:read', 'users:create', 'users:update', 'users:disable',
  'users:reset-password', 'users:assign-role',
  'roles:read', 'roles:manage', 'audit:read',
]
const standardPermissions = [...pagePermissions, ...requiredAdminPermissions]
const builtInRoles = ['admin', 'user']

function userUpdatePermissions({ password, disabled, role }) {
  const required = ['users:update']
  if (password !== undefined) required.push('users:reset-password')
  if (disabled !== undefined) required.push('users:disable')
  if (role !== undefined) required.push('users:assign-role')
  return required
}

function canManageRole(actor, role, grants) {
  return actor.role === 'admin' || (
    role !== 'admin' && grants.every((grant) => actor.permissions.includes(grant))
  )
}

module.exports = {
  standardPermissions,
  requiredAdminPermissions,
  builtInRoles,
  userUpdatePermissions,
  canManageRole,
}
