import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PermissionSelector from '../../src/PermissionSelector'
import { permissionLimit, requiredAdminPermissions, standardPermissions } from '../../src/permissions'

function Selector({
  role = 'editor', original = [], actorRole = 'admin', grants = [],
}: { role?: string; original?: string[]; actorRole?: string; grants?: string[] }) {
  const [selected, setSelected] = useState(original)
  return (
    <PermissionSelector
      role={role}
      original={original}
      selected={selected}
      onChange={setSelected}
      actorRole={actorRole}
      grants={grants}
    />
  )
}

it('matches the server catalog and required admin grants', () => {
  const backend = jest.requireActual('../../backend/permissions')
  expect(permissionLimit('manager')).toEqual(backend.managerPermissions)
  expect(permissionLimit('auditor')).toEqual(backend.auditorPermissions)
  expect(standardPermissions).toEqual(backend.standardPermissions)
  expect(standardPermissions).toContain('erd:deploy')
  expect(permissionLimit('manager')).not.toContain('erd:deploy')
  expect(requiredAdminPermissions).toEqual(backend.requiredAdminPermissions)
})

it('keeps mandatory administrator permissions selected during bulk changes', async () => {
  const user = userEvent.setup()
  render(<Selector role="admin" original={requiredAdminPermissions} />)
  expect(screen.getAllByRole('checkbox')).toHaveLength(standardPermissions.length)
  await user.click(screen.getByRole('button', { name: 'Select all' }))
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(standardPermissions.length)
  await user.click(screen.getByRole('button', { name: 'Clear all' }))
  const checked = screen.getAllByRole('checkbox', { checked: true })
  expect(checked).toHaveLength(11)
  checked.forEach((box) => expect(box).toBeDisabled())
  expect(screen.getByRole('checkbox', { name: 'Home' })).toBeEnabled()
})

it('restricts direct and bulk selection to delegated grants', async () => {
  const user = userEvent.setup()
  render(<Selector actorRole="operator" grants={['roles:manage', 'roles:read']} />)
  const reset = screen.getByRole('checkbox', { name: 'Reset passwords' })
  expect(reset).toBeDisabled()
  await user.click(reset)
  await user.click(screen.getByRole('button', { name: 'Select all' }))
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2)
  expect(screen.getByRole('checkbox', { name: 'Manage roles' })).toBeChecked()
  expect(reset).not.toBeChecked()
})

it('preserves custom grants and permits undoing removal before saving', async () => {
  const user = userEvent.setup()
  render(<Selector original={['reports:read']} />)
  const custom = screen.getByRole('checkbox', { name: 'reports:read' })
  await user.click(screen.getByRole('checkbox', { name: 'Home' }))
  expect(custom).toBeChecked()
  await user.click(custom)
  expect(custom).not.toBeChecked()
  await user.click(custom)
  expect(custom).toBeChecked()
})

it.each(['manager', 'auditor'])('limits bulk selection for %s', async (role) => {
  const user = userEvent.setup()
  render(<Selector role={role} />)
  await user.click(screen.getByRole('button', { name: 'Select all' }))
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(role === 'manager' ? 12 : 4)
  expect(screen.getByRole('checkbox', { name: 'Assign roles' })).toBeDisabled()
  expect(screen.getByRole('checkbox', { name: 'Manage roles' })).toBeDisabled()
  expect(screen.getByRole('checkbox', { name: 'Page 4' })).toHaveProperty('checked', role === 'manager')
  expect(screen.getByRole('checkbox', { name: 'Page 5' })).toHaveProperty('checked', role === 'manager')
  expect(screen.getByRole('checkbox', { name: 'Checkers' })).toHaveProperty('checked', role === 'manager')
  expect(screen.getByRole('checkbox', { name: 'View models' })).toBeDisabled()
  expect(screen.getByRole('checkbox', { name: 'Solitaire' })).toHaveProperty('checked', role === 'manager')
  if (role === 'auditor') expect(screen.getByRole('checkbox', { name: 'Edit users' })).toBeDisabled()
})
