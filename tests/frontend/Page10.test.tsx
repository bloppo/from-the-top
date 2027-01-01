import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Page10 from '../../src/Page10'

jest.mock('../../src/auth', () => ({useAuth: () => ({permissions:['sculpture:read','sculpture:create']})}))

it('guards unsaved changes and clears the workspace only after confirmation', async () => {
  const user = userEvent.setup()
  render(<Page10/>)
  const confirm = jest.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  try {
    await user.selectOptions(screen.getByLabelText('Model'),'Cube')
    await user.click(screen.getByText('New'))
    expect(screen.getByLabelText('Model')).toHaveValue('Cube')
    await user.click(screen.getByText('New'))
    expect(screen.getByLabelText('Model')).toHaveValue('Icosahedron')
    await user.clear(screen.getByLabelText(/Edge length/))
    expect(screen.getByText('Save')).toBeDisabled()
  } finally {
    confirm.mockRestore()
  }
})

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
  const length = screen.getByRole('spinbutton', {name: /Edge length/})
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

it('switches models, derives dimensions and keeps display controls independent of volume', async () => {
  const user = userEvent.setup()
  render(<Page10/>)
  const model = screen.getByLabelText('Model')
  const inspect = screen.getByLabelText('Inspect')
  await user.selectOptions(model, 'Cube')
  expect(screen.getByText('1000000.00 mm³')).toBeVisible()
  const diameter = screen.getByLabelText(/Overall diameter/)
  await user.clear(diameter)
  await user.type(diameter, '200')
  expect(Number((screen.getByLabelText(/Edge length/) as HTMLInputElement).value)).toBeCloseTo(200/Math.sqrt(3))
  await user.selectOptions(inspect, 'P01')
  expect(screen.getByText(/Square/)).toBeVisible()
  const slider = screen.getByRole('slider', { name: /Exploded view/ })
  fireEvent.change(slider, {target: {value: '55'}})
  expect(slider).toHaveValue('55')
  await user.click(screen.getByLabelText('Isolate selected'))
  expect(slider).toBeDisabled()
  expect(screen.getByText('1539600.72 mm³')).toBeVisible()
  await user.selectOptions(model, 'Dodecahedron')
  expect(slider).toBeEnabled()
  expect(inspect).toHaveValue('')
  await user.selectOptions(inspect, 'P12')
  expect(screen.getByText(/Pentagon/)).toBeVisible()
})

it('subdivides, projects and restores the base panels without stale selection', async () => {
  const user = userEvent.setup()
  render(<Page10/>)
  fireEvent.change(screen.getByRole('slider', {name:/Frequency/}), {target:{value:'3'}})
  expect(screen.getByText(/20 base panels.*180 triangles/)).toBeVisible()
  const inspect = screen.getByLabelText('Inspect')
  await user.selectOptions(inspect,'P180')
  expect(screen.getByText(/Original panel/)).toHaveTextContent('P20')
  await user.click(screen.getByLabelText('Isolate selected'))
  await user.click(screen.getByLabelText('Spherical'))
  expect(inspect).toHaveValue('')
  expect(screen.getByLabelText('Isolate selected')).not.toBeChecked()
  await user.click(screen.getByText('Reset tessellation'))
  expect(screen.getByLabelText('Flat')).toBeChecked()
  expect(within(inspect).getAllByRole('option')).toHaveLength(51)
})
