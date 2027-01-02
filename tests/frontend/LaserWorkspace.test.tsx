import { render,screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LaserWorkspace from '../../src/sculpture-designer/LaserWorkspace'
import type { CuttingPattern } from '../../src/sculpture-designer/types'

const outline = [{x:0,y:0},{x:40,y:0},{x:40,y:20},{x:0,y:20}]
const cut:CuttingPattern = {outline,width:40,height:20,code:'A01',panel:{id:'P01',area:800},quantity:1,annotations:[],
  holes:[[{x:3,y:3},{x:6,y:3},{x:6,y:5},{x:3,y:5}]],
  folds:[{start:{x:10,y:0},end:{x:10,y:20},direction:'Mountain'}]}

it('blocks invalid compensation and regenerates the preview as settings change',async () => {
  const user = userEvent.setup()
  render(<LaserWorkspace source={{patterns:[cut]}} close={jest.fn()}/>)
  await user.click(screen.getByLabelText('Apply compensation'))
  expect(screen.getByRole('alert')).toHaveTextContent('positive')
  expect(screen.queryByText('Download DXF')).toBeNull()
  await user.type(screen.getByLabelText('Measured kerf (mm)'),'.2')
  expect(screen.getByText('Download DXF')).toBeVisible()
  expect(screen.getByLabelText('DXF toolpaths').querySelectorAll('path')).toHaveLength(3)
  await user.click(screen.getByLabelText('Fold lines'))
  expect(screen.getByLabelText('DXF toolpaths').querySelectorAll('path')).toHaveLength(2)
})
