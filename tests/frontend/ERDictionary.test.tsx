import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DataDictionary from '../../src/er-designer/DataDictionary'
import VersionPreview from '../../src/er-designer/VersionPreview'
import type { Model } from '../../src/er-designer/types'

const model: Model = {
  id: 'shop', name: 'Shop', revision: 2, relationships: [],
  tables: [{ id: 'items', name: 'Items', x: 0, y: 0, description: 'Inventory', columns:
    ['sku', 'cost'].map(name => ({ name, id: name, dataType: 'TEXT', nullable: false, primary: name === 'sku',
      unique: false, defaultValue: '', businessDefinition: name === 'sku' ? 'Stock code' : '' })) }],
}
function setup(update = false) {
  const edit = jest.fn()
  render(<DataDictionary model={model} actions={{ create: false, remove: false, update, edit, save: jest.fn() }}/>)
  return { edit, user: userEvent.setup() }
}

it('filters and sorts for readers with no edit controls', async () => {
  const { user } = setup()
  expect(screen.getByText('67%')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Edit Items.sku' })).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Column' }))
  expect(within(screen.getAllByRole('row')[1]).getByText('cost')).toBeVisible()
  await user.type(screen.getByRole('searchbox'), 'stock')
  expect(screen.getByText('1 of 2 columns')).toBeVisible()
  expect(screen.queryByText('cost')).toBeNull()
  await user.clear(screen.getByRole('searchbox'))
  await user.selectOptions(screen.getByLabelText('Filter by key'), 'Missing')
  expect(screen.queryByText('sku')).toBeNull()
  expect(screen.getByText('cost')).toBeVisible()
})

it('uses the existing editor for a selected column', async () => {
  const { user, edit } = setup(true)
  await user.click(screen.getByRole('button', { name: 'Edit Items.sku' }))
  expect(edit).toHaveBeenCalledWith({ kind: 'column', table: model.tables[0], column: model.tables[0].columns[0] })
})

it('shows edited definitions separately from schema changes', () => {
  const from = { ...model, revision: 1, description: 'Before' }
  render(<VersionPreview from={from} to={{ ...model, description: 'After' }}/>)
  expect(screen.getByText('Before → After')).toBeVisible()
  expect(screen.getByText('No schema changes.')).toBeVisible()
})
