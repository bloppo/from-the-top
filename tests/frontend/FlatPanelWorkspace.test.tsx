import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import FlatPanelWorkspace from '../../src/sculpture-designer/FlatPanelWorkspace'
import { solid } from '../../src/sculpture-designer/solids'

it('edits one edge and reports invalid dimensions',async () => {
  const user = userEvent.setup()
  render(<FlatPanelWorkspace model={solid('Cube',100)} selected="P01" select={jest.fn()} library={false}/>)
  await user.click(screen.getByLabelText('Generate tabs'))
  expect(screen.getByText(/^12 tabs ·/)).toBeVisible()
  await user.click(screen.getByLabelText('Custom dimensions'))
  await user.clear(screen.getAllByLabelText('Depth (mm)')[1])
  expect(screen.getByText('1 invalid tab')).toBeVisible()
  await user.selectOptions(screen.getByLabelText('Tab owner'),'none')
  expect(screen.getByText(/^11 tabs ·/)).toBeVisible()
})

it('shows measurements, filters panels and resets zoom',async () => {
  const user = userEvent.setup()
  const select = jest.fn()
  render(<FlatPanelWorkspace model={solid('Cube',100)} selected="P01" select={select} library={false}/>)
  expect(screen.getByText('6 panels · 1 unique pattern')).toBeVisible()
  expect(screen.getByText('60000.00 mm² (0.060000 m²)')).toBeVisible()
  await user.click(screen.getByRole('button',{name:'Zoom in'}))
  expect(screen.getByText('120%')).toBeVisible()
  await user.click(screen.getByText('Fit'))
  expect(screen.getByText('100%')).toBeVisible()
  await user.click(screen.getByLabelText(/angles/i))
  await user.click(screen.getByLabelText(/folds/i))
  expect(screen.getAllByText('Mountain 90.00°')).toHaveLength(4)
  expect(screen.getAllByText('90.0°')).toHaveLength(4)
  await user.type(screen.getByRole('searchbox'),'p03')
  await user.click(screen.getByText('P03 · A01'))
  expect(select).toHaveBeenCalledWith('P03')
})

it('toggles original and developed outlines',async () => {
  const user = userEvent.setup()
  render(<FlatPanelWorkspace model={solid('Cube',100)} selected="P01" select={jest.fn()} library={false}/>)
  await user.click(screen.getByLabelText('Generate tabs'))
  await user.click(screen.getByLabelText('Enable compensation'))
  expect(screen.getByLabelText('Original cutting outline')).toBeVisible()
  expect(screen.getByText(/Bend estimate/)).toBeVisible()
  await user.click(screen.getByLabelText('Original outline'))
  expect(screen.queryByLabelText('Original cutting outline')).toBeNull()
})
