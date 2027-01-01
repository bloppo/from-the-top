import { Box, Club, Crown, Database, FileText, Home, Network, PanelsTopLeft, Pyramid, ShieldCheck, Spade } from 'lucide-react'
import { matchPath } from 'react-router'

export const pages = [
  { path: '/', label: 'Home', icon: Home, anyOf: ['home:read'] },
  { path: '/page2', label: 'Page 2', icon: FileText, anyOf: ['page2:read'] },
  { path: '/page3', label: 'Page 3', icon: Box, anyOf: ['page3:read'] },
  { path: '/page4', label: 'Page 4', icon: PanelsTopLeft, anyOf: ['page4:read'] },
  { path: '/page5', label: 'Blackjack', icon: Spade, anyOf: ['page5:read'] },
  { path: '/page6', label: 'Checkers', icon: Crown, anyOf: ['page6:read'] },
  { path: '/page7', label: 'Solitaire', icon: Club, anyOf: ['page7:read'] },
  { path: '/page8', label: 'Domain Designer', icon: Network, anyOf: ['designer:read'] },
  { path: '/page9', label: 'ER Designer', icon: Database, anyOf: ['erd:read'] },
  { path: '/page10', label: 'Sculpture Designer', icon: Pyramid, anyOf: ['sculpture:read'] },
  {
    path: '/access-control',
    label: 'Access Control',
    icon: ShieldCheck,
    anyOf: ['users:read', 'roles:read', 'audit:read', 'sessions:read'],
  },
] as const

export type Page = (typeof pages)[number]

export function canAccess(page: Page, permissions: string[]) {
  return page.anyOf.some((grant) => permissions.includes(grant))
}

export function firstPage(permissions: string[]) {
  return pages.find((page) => canAccess(page, permissions))
}

export function loginDestination(from: unknown, permissions: string[]) {
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.includes('\\')) {
    const [path] = from.split(/[?#]/)
    const page = pages.find((entry) => matchPath(entry.path, path))
    if (path === '/starter' || (page && canAccess(page, permissions))) return from
  }
  // With no page grants, Home displays the access-denied view with logout available.
  return firstPage(permissions)?.path ?? '/'
}

type PermissionGroup = {
  title: string
  requiredForAdmin: boolean
  options: [string, string][]
}

export const permissionGroups: PermissionGroup[] = [
  {
    title: 'Page Access',
    requiredForAdmin: false,
    options: [
      ['home:read', 'Home'],
      ['page2:read', 'Page 2'],
      ['page3:read', 'Page 3'],
      ['page4:read', 'Page 4'],
      ['page5:read', 'Page 5'],
      ['page6:read', 'Checkers'],
      ['page7:read', 'Solitaire'],
    ],
  },
  {
    title: 'User Management',
    requiredForAdmin: true,
    options: [
      ['users:read', 'View users'],
      ['users:create', 'Create users'],
      ['users:update', 'Edit users'],
      ['users:disable', 'Enable or disable users'],
      ['users:reset-password', 'Reset passwords'],
      ['users:assign-role', 'Assign roles'],
    ],
  },
  {
    title: 'Role Management',
    requiredForAdmin: true,
    options: [
      ['roles:read', 'View roles'],
      ['roles:manage', 'Manage roles'],
    ],
  },
  {
    title: 'Audit',
    requiredForAdmin: true,
    options: [['audit:read', 'View audit logs']],
  },
  {
    title: 'Sessions',
    requiredForAdmin: true,
    options: [
      ['sessions:read', 'View active sessions'],
      ['sessions:revoke', 'Revoke sessions'],
    ],
  },
  {
    title: 'Domain Designer',
    requiredForAdmin: false,
    options: [
      ['designer:read', 'View models'],
      ['designer:create', 'Create models'],
      ['designer:update', 'Edit models'],
      ['designer:delete', 'Delete models'],
    ],
  },
  {
    title: 'ER Designer',
    requiredForAdmin: false,
    options: [
      ['erd:read', 'View ER diagrams'],
      ['erd:create', 'Create ER models and elements'],
      ['erd:update', 'Edit ER models and layouts'],
      ['erd:delete', 'Delete ER models and elements'],
      ['erd:import', 'Import ER models and inspect PostgreSQL metadata'],
      ['erd:deploy', 'Deploy approved PostgreSQL schema changes'],
    ],
  },
  {
    title: 'Sculpture Designer',
    requiredForAdmin: false,
    options: [
      ['sculpture:read', 'View and inspect sculptures'],
      ['sculpture:create', 'Create and duplicate sculptures'],
      ['sculpture:update', 'Save changes and rename sculptures'],
      ['sculpture:delete', 'Delete sculptures'],
    ],
  },
]

export const standardPermissions = permissionGroups.flatMap((group) => group.options.map(([key]) => key))
export const requiredAdminPermissions = permissionGroups
  .filter((group) => group.requiredForAdmin)
  .flatMap((group) => group.options.map(([key]) => key))

export const builtInRoles = ['admin', 'user', 'manager', 'auditor']

export function permissionLimit(role: string | null): string[] | undefined {
  if (role === 'manager') {
    return [
      'home:read', 'page2:read', 'page3:read', 'page4:read', 'page5:read', 'page6:read', 'page7:read', 'users:read',
      'users:create', 'users:update', 'users:disable', 'users:reset-password',
    ]
  }
  if (role === 'auditor') return ['home:read', 'users:read', 'roles:read', 'audit:read']
}
