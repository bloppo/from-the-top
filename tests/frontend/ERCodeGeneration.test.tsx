import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CodeGeneration from '../../src/er-designer/CodeGeneration'
import type { Model } from '../../src/er-designer/types'

const model: Model = {
  id: 'shop', revision: 1, name: 'Shop', relationships: [],
  tables: ['Products', 'Customers'].map(name => ({
    id: name, name, x: 0, y: 0, columns: [
      { id: name + '_id', name: 'id', dataType: 'UUID', primary: true, nullable: false, defaultValue: '', unique: false },
    ],
  })),
}

it('switches between tables, copies the displayed file and refreshes the preview on revision changes', async () => {
  const user = userEvent.setup()
  const { rerender } = render(<CodeGeneration model={model}/>)
  expect(screen.getByText('Products.types.ts')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Customers' }))
  const area = screen.getByLabelText('TypeScript preview') as HTMLTextAreaElement
  expect(area.readOnly).toBe(true)
  expect(area.value).toContain('interface CustomersRow')
  await user.click(screen.getByText('Copy code'))
  expect(await navigator.clipboard.readText()).toEqual(area.value)
  expect(screen.getByText('Download .ts')).toBeEnabled()
  rerender(<CodeGeneration model={{ ...model, revision: 2 }}/>)
  expect(screen.queryByText('TypeScript copied.')).toBeNull()
  expect(screen.getByText('Customers.types.ts')).toBeVisible()
})

it('keeps the selected table when switching to its repository and back', async () => {
  const user = userEvent.setup()
  render(<CodeGeneration model={model}/>)
  await user.click(screen.getByRole('button', { name: 'Customers' }))
  await user.click(screen.getByText('Repositories'))
  expect(screen.getByText('Customers.repository.ts')).toBeVisible()
  expect((screen.getByLabelText('Repository preview') as HTMLTextAreaElement).value).toContain('class CustomersRepository')
  expect(screen.getByText(/Updates are omitted/, { selector: 'li' })).toBeVisible()
  await user.click(screen.getByText('TypeScript Types'))
  expect(screen.getByText('Customers.types.ts')).toBeVisible()
})

it('shows the selected API and its matching downloadable OpenAPI document', async () => {
  const user = userEvent.setup()
  render(<CodeGeneration model={model}/>)
  await user.click(screen.getByText('REST APIs'))
  expect(screen.getByText('Products.api.ts')).toBeVisible()
  expect((screen.getByLabelText('REST APIs preview') as HTMLTextAreaElement).value).toContain('registerProductsApi')
  await user.click(screen.getByText('OpenAPI'))
  expect(screen.getByText('Products.openapi.json')).toBeVisible()
  expect(screen.getByText('Download .json')).toBeEnabled()
  expect(JSON.parse((screen.getByLabelText('OpenAPI preview') as HTMLTextAreaElement).value).paths['/api/products'].get).toBeDefined()
})

it('switches between generated React files without calling the generated API', async () => {
  const user = userEvent.setup()
  const fetch = jest.spyOn(globalThis, 'fetch').mockClear()
  try {
    render(<CodeGeneration model={model}/>)
    await user.click(screen.getByText('React Frontend'))
    expect(screen.getByText('ProductsPage.tsx')).toBeVisible()
    await user.click(screen.getByText('Form'))
    expect(screen.getByText('ProductsForm.tsx')).toBeVisible()
    expect(screen.getByText('Download .tsx')).toBeVisible()
    await user.click(screen.getByText('API client'))
    await user.click(screen.getByText('Customers'))
    expect(screen.getByText('CustomersApi.ts')).toBeVisible()
    expect(screen.getByText('Download .ts')).toBeVisible()
    expect(fetch).not.toHaveBeenCalled()
  } finally { fetch.mockRestore() }
})

it('explains how to get started when the model has no tables', () => {
  render(<CodeGeneration model={{ ...model, tables: [] }}/>)
  expect(screen.getByText('Add a table to generate TypeScript.')).toBeVisible()
  expect(screen.queryByRole('textbox')).toBeNull()
})
