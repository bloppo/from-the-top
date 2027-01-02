import { defaultRibs } from '../../src/sculpture-designer/ribSettings'
import { defaultGussets } from '../../src/sculpture-designer/gussetSettings'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { render,screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AssemblyWorkspace from '../../src/sculpture-designer/AssemblyWorkspace'
import { solid } from '../../src/sculpture-designer/solids'

it('identifies supports on the selected connection',() => {
  render(<AssemblyWorkspace model={solid('Cube',100)} selected="E01" select={jest.fn()} openFlat={jest.fn()}
    tabs={{...defaultTabs,gussets:{...defaultGussets,enabled:true}}}/>)
  expect(screen.getByText(/G01-1 · 50.00 mm/)).toBeVisible()
})

jest.mock('../../src/sculpture-designer/AssemblyViewport',() => () => null)
jest.mock('../../src/sculpture-designer/AssemblyAnimation',() => () => null)

it('returns to the inspected joint after playback',async () => {
  const user = userEvent.setup()
  render(<AssemblyWorkspace model={solid('Cube',100)} selected="E01" select={jest.fn()} openFlat={jest.fn()}/>)
  await user.click(screen.getByText('Sequence'))
  expect(screen.getByLabelText('Assembly step')).toHaveValue('1')
  await user.click(screen.getByText('Inspect'))
  expect(screen.getByText(/Interior angle 90/)).toBeVisible()
})

it('filters connections, inspects signed angles and follows panel links',async () => {
  const user = userEvent.setup()
  const select = jest.fn()
  render(<AssemblyWorkspace model={solid('Icosahedron',100)} selected="E01" select={select} openFlat={jest.fn()}/>)
  expect(screen.getByText('30 connections · 1 group')).toBeVisible()
  expect(screen.getByText('Interior angle 138.19°')).toBeVisible()
  await user.type(screen.getByRole('searchbox'),'p01')
  expect(screen.getByText('3 matches')).toBeVisible()
  await user.selectOptions(screen.getByLabelText('Fold type'),'Boundary')
  expect(screen.getByText('0 matches')).toBeVisible()
  await user.click(screen.getByRole('button',{name:/P01 · V/}))
  expect(select).toHaveBeenCalledWith('P01')
})

it('shows the ribs touching a cube panel',() => {
  render(<AssemblyWorkspace model={solid('Cube',100)} selected="P01" select={jest.fn()} openFlat={jest.fn()}
    tabs={{...defaultTabs,ribs:{...defaultRibs,enabled:true}}}/>)
  expect(screen.getByText('Ribs crossing selected panels')).toBeVisible()
})
