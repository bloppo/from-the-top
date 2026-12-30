import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CodeGeneration from '../../src/er-designer/CodeGeneration'
import { createPreviewApi } from '../../src/er-designer/previewApi'
import { previewData } from '../../src/er-designer/previewData'
import { parseSQL } from '../../src/er-designer/sqlParser'

const { model } = parseSQL('CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL); CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers(id));')

jest.mock('virtual:er-preview', () => ({
  createERPage: ({ title }: { title: string }) => () => <p>Previewing {title}</p>,
}), { virtual: true })

it('navigates tables and resets or closes the temporary session', async () => {
  const user = userEvent.setup()
  render(<CodeGeneration model={model}/>)
  await user.click(screen.getByText('Live Preview'))
  await user.selectOptions(await screen.findByLabelText('Preview table'), '1')
  expect(screen.getByText('Previewing orders')).toBeVisible()
  await user.click(screen.getByText('Reset sample data'))
  expect(screen.getByText('Previewing customers')).toBeVisible()
  await user.click(screen.getByText('Close preview'))
  expect(screen.getByText('Download Project ZIP')).toBeEnabled()
})

it('isolates edits, checks references and paginates filtered or sorted records', async () => {
  const { tables } = previewData(model)
  const customers = createPreviewApi(tables, tables[0])
  const orders = createPreviewApi(tables, tables[1])
  const parent = await customers.saveRow(null, { id: 45, name: 'Example' })
  await customers.saveRow(parent, { name: 'Updated' })
  expect((await orders.lookup(tables[0].path, 0))[0].name).toBe('Updated')
  const child = await orders.saveRow(null, { id: 45, customer_id: 45 })
  await expect(customers.deleteRow(parent)).rejects.toThrow(/referenced/)
  await expect(orders.saveRow(child, { customer_id: 500 })).rejects.toThrow(/reference/)
  expect(await orders.listRows(new URLSearchParams('sort=id&direction=desc&offset=1&limit=2'))).toEqual([
    { id: 30, customer_id: 30 }, { id: 29, customer_id: 29 },
  ])
  expect(await orders.listRows(new URLSearchParams('filter=customer_id&value=45'))).toEqual([child])
  await orders.deleteRow(child)
  await customers.deleteRow(parent)
  expect(previewData(model).tables[0].rows).toHaveLength(30)
})
