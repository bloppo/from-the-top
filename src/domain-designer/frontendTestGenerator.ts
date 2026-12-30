import type { GeneratedFile } from './types'

export function frontendTests(): GeneratedFile[] {
  const content = /* language=TEXT */ `import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../src/App'
import { project, type Resource } from '../src/model'
import Records from '../src/pages/Records'
import Command from '../src/pages/Command'

const example: Resource = {
  name: 'Item', route: '/api/items', title: 'Items', kind: 'root',
  fields: [{ name: 'quantity', type: 'Integer', identifier: false, required: true, unique: false }],
}
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('shows the project dashboard and collapses navigation', async () => {
  const user = userEvent.setup()
  render(<App />)
  expect(screen.getAllByText(project).length).toBeGreaterThan(0)
  await user.click(screen.getByText('Collapse'))
  expect(screen.queryByRole('navigation')).toBeNull()
})

it('creates, edits, searches and deletes records using the API', async () => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  const user = userEvent.setup()
  const fetch = vi.fn().mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json({ id: 'one', data: { quantity: 3 } }))
    .mockResolvedValueOnce(Response.json({ id: 'one', data: { quantity: 5 } }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetch)
  render(<Records resource={example} />)
  await screen.findByText('No records yet.')
  await user.click(screen.getByText('New Item'))
  await user.type(screen.getByLabelText('Quantity'), '3')
  await user.click(screen.getByText('Save'))
  expect(fetch).toHaveBeenCalledWith('/api/items', expect.objectContaining({ method: 'POST', body: '{"quantity":3}' }))
  await user.click(await screen.findByText('Edit'))
  await user.clear(screen.getByLabelText('Quantity'))
  await user.type(screen.getByLabelText('Quantity'), '5')
  await user.click(screen.getByText('Save'))
  await screen.findByText('5')
  expect(fetch).toHaveBeenCalledWith('/api/items/one', expect.objectContaining({ method: 'PUT' }))
  await user.type(screen.getByRole('searchbox'), 'x')
  await screen.findByText('No matches.')
  await user.clear(screen.getByRole('searchbox'))
  await user.click(screen.getByText('Delete'))
  await user.click(screen.getByText('Confirm delete'))
  await screen.findByText('No records yet.')
  expect(fetch).toHaveBeenLastCalledWith('/api/items/one', expect.objectContaining({ method: 'DELETE' }))
})

it('reports an unimplemented command', async () => {
  const user = userEvent.setup()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 501 })))
  render(<Command resource={{ ...example, kind: 'command', title: 'Run action', fields: [] }} />)
  await user.click(screen.getByRole('button'))
  expect((await screen.findByRole('alert')).textContent).toContain('no implementation')
})
`
  return [{ path: 'frontend/tests/app.test.tsx', content }]
}
