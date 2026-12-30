import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CompareDialog from '../../src/er-designer/CompareDialog'
import { parseSQL } from '../../src/er-designer/sqlParser'
import { request } from '../../src/er-designer/api'

jest.mock('../../src/er-designer/api', () => ({ request: jest.fn() }))

const target = { ...parseSQL('CREATE TABLE t(id INT PRIMARY KEY);').model, id: 'next', name: 'Desired' }
const source = { ...parseSQL('CREATE TABLE t(id INT PRIMARY KEY, old TEXT);').model, id: 'prev', name: 'Original' }

it('keeps risky SQL out of previews until selected and hides live access from readers', async () => {
  const user = userEvent.setup()
  render(<CompareDialog models={[source, target]} target={target} close={jest.fn()} canImport={false}/>)
  expect(screen.queryByText('Live PostgreSQL')).toBeNull()
  await user.click(screen.getByText('Show differences'))
  expect(await screen.findByText('Preview migration')).toBeDisabled()
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByText('Preview migration'))
  expect((await screen.findByLabelText('PostgreSQL') as HTMLTextAreaElement).value).toContain('DROP COLUMN "old"')
  expect(request).not.toHaveBeenCalled()
})

it('reads live metadata using the protected catalog endpoints', async () => {
  const user = userEvent.setup()
  jest.mocked(request).mockResolvedValueOnce([{ schema: 'shop', name: 't' }])
    .mockResolvedValueOnce([{ name: 't', columns: [{ name: 'id', dataType: 'integer', nullable: false }], constraints: [{ kind: 'p', columns: ['id'] }] }])
  render(<CompareDialog models={[target]} target={target} close={jest.fn()} canImport/>)
  await user.selectOptions(screen.getByLabelText('Compare from'), 'live')
  await screen.findByText('shop')
  await user.click(screen.getByText('Show differences'))
  expect(await screen.findByText(/No differences/)).toBeVisible()
  expect(request).toHaveBeenLastCalledWith('POST', 'import/preview', { schema: 'shop', tables: ['t'] })
})
