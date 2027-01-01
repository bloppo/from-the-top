import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Page10 from '../../src/Page10'

jest.mock('../../src/sculpture-designer/SculptureViewport', () => ({
  __esModule: true,
  default: ({ select, display }: { select: (id:string) => void, display: { surfaces: boolean } }) =>
    display.surfaces ? <button onClick={() => select('P01')}>Pick triangle</button> : null,
}))

it('inspects geometry, changes dimensions and follows adjacent panels', async () => {
  const user = userEvent.setup()
  render(<Page10/>)
  await user.click(screen.getByText('Pick triangle'))
  const inspector = within(screen.getByLabelText('Properties'))
  expect(inspector.getByText(/4330\.13 mm²/)).toBeVisible()
  const length = screen.getByRole('spinbutton')
  await user.clear(length)
  expect(screen.getByRole('alert')).toBeVisible()
  await user.type(length, '200')
  expect(inspector.getByText(/17320\.51 mm²/)).toBeVisible()
  await user.click(inspector.getByRole('button', {name:'E01'}))
  expect(inspector.getByText(/138.19°/)).toBeVisible()
  expect(inspector.getByText(/41.81°/)).toBeVisible()
  expect(inspector.getByText(/200.00 mm/)).toBeVisible()
  await user.click(inspector.getByRole('button', {name:'P01'}))
  expect(inspector.getByRole('heading', {name:'Panel P01'})).toBeVisible()
  await user.click(screen.getByLabelText('Surfaces'))
  expect(screen.queryByText('Pick triangle')).toBeNull()
  expect(inspector.getByRole('heading', {name:'Properties'})).toBeVisible()
  await user.selectOptions(inspector.getByRole('combobox'), 'E02')
  await user.keyboard('{Escape}')
  expect(inspector.getByRole('combobox')).toHaveValue('')
})
