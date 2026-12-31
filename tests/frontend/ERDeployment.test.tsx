import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DeploymentDialog from '../../src/er-designer/DeploymentDialog'
import { planDeployment, type Snapshot } from '../../src/er-designer/deploymentPlanner'
import { generateMigration } from '../../src/er-designer/migrationGenerator'
import { request } from '../../src/er-designer/api'
import type { Model } from '../../src/er-designer/types'

jest.mock('../../src/er-designer/api', () => ({ request: jest.fn() }))

const model: Model = {
  id: 'one', revision: 2, name: 'Shop', relationships: [],
  tables: [{ id: 'a', name: 'Invoice', x: 0, y: 0, columns: [
    { id: 'b', name: 'id', primary: true, unique: false, dataType: 'INTEGER', nullable: false, defaultValue: '' },
  ] }],
}
const empty: Snapshot = { database: 'shop', readOnly: false, canCreate: true, conflicts: [], tables: [] }
const live: Snapshot = { ...empty, tables: [{
  owned: true, name: 'Invoice', columns: [{ name: 'id', nullable: false, dataType: 'integer', hasDefault: false }],
  constraints: [{ kind: 'p', columns: ['id'], name: 'invoice_pk' }],
}] }

beforeEach(() => jest.resetAllMocks())

it('detects no changes and reports privilege and name conflicts', () => {
  expect(planDeployment(model, 'public', live).status).toBe('No changes detected')
  const plan = planDeployment(model, 'public', { ...empty, readOnly: true, canCreate: false, conflicts: ['Invoice'] })
  expect(plan.status).toBe('Blocked')
  expect(plan.blockers).toHaveLength(2)
  expect(generateMigration(plan.diff)).toBe('')
})

it('classifies destructive and manual changes and excludes them from the default preview', () => {
  const invoice = live.tables[0]
  const plan = planDeployment(model, 'public', { ...live, tables: [
    { ...invoice, owned: false, columns: [...invoice.columns,
      { name: 'notes', nullable: true, dataType: 'text', hasDefault: false }] },
    { ...invoice, name: 'Other' },
  ] })
  expect(plan.counts).toMatchObject({ High: 1, Manual: 1 })
  expect(plan.blockers.join()).toMatch(/ownership/)
  expect(generateMigration(plan.diff)).toBe('')
  const sql = generateMigration(plan.diff, new Set([0, 1]))
  expect(sql).toContain('DROP COLUMN "notes"')
  expect(sql).not.toContain('DROP TABLE')
  expect(sql).toContain('Partial migration')
})

it('checks an empty target and previews qualified SQL without applying changes', async () => {
  const user = userEvent.setup()
  jest.mocked(request).mockResolvedValueOnce(['test"schema']).mockResolvedValueOnce(empty)
  render(<DeploymentDialog model={model} close={jest.fn()}/>)
  await screen.findByRole('option', { name: 'test"schema' })
  await user.selectOptions(screen.getByLabelText('Target schema'), 'test"schema')
  await user.click(screen.getByText('Check readiness'))
  expect(await screen.findByText('Preliminary checks passed')).toBeVisible()
  expect(screen.queryByText('Review deployment')).toBeNull()
  expect(request).toHaveBeenLastCalledWith('POST', 'deployment/check', { schema: 'test"schema', tables: ['Invoice'] })
  await user.click(screen.getByText('Preview SQL'))
  expect((await screen.findByLabelText('PostgreSQL') as HTMLTextAreaElement).value).toContain('CREATE TABLE "test""schema"."Invoice"')
  expect(request).toHaveBeenCalledTimes(2)
})

it('clears stale results on target change or failed recheck', async () => {
  const user = userEvent.setup()
  jest.mocked(request).mockResolvedValueOnce(['one', 'two']).mockResolvedValueOnce(empty)
    .mockRejectedValueOnce(new Error('Schema unavailable'))
  render(<DeploymentDialog model={model} close={jest.fn()}/>)
  await screen.findByRole('option', { name: 'one' })
  const select = screen.getByLabelText('Target schema')
  await user.selectOptions(select, 'one')
  await user.click(screen.getByText('Check readiness'))
  expect(screen.getByText('Preview SQL')).toBeEnabled()
  await user.selectOptions(select, 'two')
  expect(screen.getByText('Preview SQL')).toBeDisabled()
  await user.click(screen.getByText('Check readiness'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Schema unavailable')
  expect(screen.getByText('Preview SQL')).toBeDisabled()
})

it('requires an exact schema confirmation and sends only review identity, never SQL', async () => {
  const user = userEvent.setup()
  const review = { database: 'shop', token: 'review', expiresAt: Date.now() + 300000, statements: ['CREATE TABLE example (id INTEGER)'] }
  jest.mocked(request).mockResolvedValueOnce(['public']).mockResolvedValueOnce(empty)
    .mockResolvedValueOnce(review).mockResolvedValueOnce({ statementCount: 1 })
  render(<DeploymentDialog model={model} canDeploy close={jest.fn()}/>)
  await screen.findByRole('option', { name: 'public' })
  await user.selectOptions(screen.getByLabelText('Target schema'), 'public')
  await user.click(screen.getByText('Check readiness'))
  await user.click(await screen.findByText('Review deployment'))
  expect(await screen.findByLabelText('Deployment SQL')).toHaveValue(review.statements[0] + ';')
  const confirm = screen.getByText('Deploy now')
  const input = screen.getByLabelText(/to confirm/)
  await user.type(input, 'Public')
  expect(confirm).toBeDisabled()
  await user.clear(input)
  await user.type(input, 'public')
  await user.click(confirm)
  expect(request).toHaveBeenLastCalledWith('POST', 'deployment/execute', {
    modelId: 'one', revision: 2, schema: 'public', token: 'review', expiresAt: review.expiresAt, confirmation: 'public',
  })
  expect(await screen.findByRole('status')).toHaveTextContent('Deployment committed')
  expect(screen.queryByText('Review deployment')).toBeNull()
})
