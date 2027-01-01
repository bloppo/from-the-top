import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ImportMeshDialog from '../../src/sculpture-designer/ImportMeshDialog'

it('previews an open mesh and applies a target height', async () => {
  const user = userEvent.setup()
  const apply = jest.fn()
  render(<ImportMeshDialog close={jest.fn()} apply={apply}/>)
  const file = new File(['triangle'],'panel.obj')
  Object.defineProperty(file,'text',{value:async ()=>'v 0 0 0\nv 10 0 0\nv 0 10 0\nf 1 2 3'})
  await user.upload(screen.getByLabelText(/browse/),file)
  expect(await screen.findByText(/Enclosed volume unavailable/)).toBeVisible()
  await user.type(screen.getByLabelText(/Target height/),'30')
  await user.click(screen.getByText('Import'))
  expect(apply).toHaveBeenCalledWith(expect.objectContaining({filename:'panel.obj',geometryVersion:2,
    options:expect.objectContaining({scale:3})}))
})

it('requires a reduction before an oversized import', async () => {
  const user = userEvent.setup()
  render(<ImportMeshDialog close={jest.fn()} apply={jest.fn()}/>)
  const rows = ['v 0 0 0']
  for (let i=0;i<=10001;i++) rows.push('v '+i+' 1 0')
  for (let i=0;i<10001;i++) rows.push('f 1 '+(i+2)+' '+(i+3))
  const file = new File([rows.join('\n')],'fan.obj')
  Object.defineProperty(file,'text',{value:async () => rows.join('\n')})
  await user.upload(screen.getByLabelText(/browse/),file)
  expect(await screen.findByText('Preview simplification')).toBeEnabled()
  expect(screen.queryByRole('button',{name:'Import'})).toBeNull()
})

it('blocks a degenerate triangle', async () => {
  const user = userEvent.setup()
  render(<ImportMeshDialog close={jest.fn()} apply={jest.fn()}/>)
  const file = new File(['invalid'],'bad.obj')
  Object.defineProperty(file,'text',{value:async ()=>'v 0 0 0\nv 1 0 0\nv 2 0 0\nf 1 2 3'})
  await user.upload(screen.getByLabelText(/browse/),file)
  expect(await screen.findByRole('alert')).toBeVisible()
  expect(screen.getByText('Import')).toBeDisabled()
})
