const pagePermissions = ['home:read', 'page2:read', 'page3:read', 'page4:read', 'page5:read', 'page6:read', 'page7:read']
const requiredAdminPermissions = [
  'users:read', 'users:create', 'users:update', 'users:disable',
  'users:reset-password', 'users:assign-role',
  'roles:read', 'roles:manage', 'audit:read',
  'sessions:read', 'sessions:revoke',
]
const designerPermissions = ['designer:read', 'designer:create', 'designer:update', 'designer:delete']
const erPermissions = ['erd:read', 'erd:create', 'erd:update', 'erd:delete', 'erd:import', 'erd:deploy']
const sculpturePermissions = ['sculpture:read', 'sculpture:create', 'sculpture:update', 'sculpture:delete']
const standardPermissions = [...pagePermissions, ...requiredAdminPermissions, ...designerPermissions, ...erPermissions, ...sculpturePermissions]
const managerPermissions = [
  ...pagePermissions, 'users:read', 'users:create', 'users:update',
  'users:disable', 'users:reset-password',
]
const auditorPermissions = ['home:read', 'users:read', 'roles:read', 'audit:read']
const builtInRoles = ['admin', 'user', 'manager', 'auditor']

function effectivePermissions(role, grants) {
  if (role !== 'admin') grants = grants.filter((grant) => !grant.startsWith('sessions:'))
  if (role === 'manager') return grants.filter((grant) => managerPermissions.includes(grant))
  if (role === 'auditor') return grants.filter((grant) => auditorPermissions.includes(grant))
  return grants
}

// Role grants still govern delegation. Only demo can use the Blackjack grant.
function sessionPermissions(username, roleGrants) {
  return username === 'demo' ? roleGrants : roleGrants.filter(grant => grant !== 'page5:read')
}

function userUpdatePermissions({ password, disabled, role }) {
  const required = ['users:update']
  if (password !== undefined) required.push('users:reset-password')
  if (disabled !== undefined) required.push('users:disable')
  if (role !== undefined) required.push('users:assign-role')
  return required
}

function canManageRole(actor, role, grants) {
  if (actor.role === 'admin') return true
  if (actor.role === 'auditor') return false
  if (actor.role === 'manager' && role !== 'user') return false
  if (builtInRoles.includes(role) && role !== 'user') return false
  return grants.every((grant) => actor.roleGrants.includes(grant))
}

module.exports = {
  standardPermissions,
  requiredAdminPermissions,
  builtInRoles,
  managerPermissions,
  auditorPermissions,
  effectivePermissions,
  sessionPermissions,
  userUpdatePermissions,
  canManageRole,
}
