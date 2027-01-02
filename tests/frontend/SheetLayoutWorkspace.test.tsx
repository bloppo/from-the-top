import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SheetLayoutWorkspace from '../../src/sculpture-designer/SheetLayoutWorkspace'
import { createWorker } from '../../src/sculpture-designer/sheetWorker'
import { nest } from '../../src/sculpture-designer/sheetNesting'
import { stockParts } from '../../src/sculpture-designer/fabricationInventory'
import { defaults } from '../../src/sculpture-designer/exportSettings'
import { defaultSheet } from '../../src/sculpture-designer/sheetSettings'
import { solid } from '../../src/sculpture-designer/solids'

const parts = stockParts(solid('Cube',100),defaults.tabs,defaults.output,defaultSheet)

jest.mock('../../src/sculpture-designer/sheetWorker',() => ({createWorker:jest.fn()}))
it('cancels jobs, inspects parts and discards stale results',async () => {
  const user = userEvent.setup()
  const worker = {terminate:jest.fn(),postMessage:jest.fn(),onmessage:jest.fn()}
  ;(createWorker as jest.Mock).mockReturnValue(worker)
  const props = {...defaults,model:solid('Cube',100),sheet:defaultSheet,setSheet:jest.fn(),setTabs:jest.fn()}
  const {rerender} = render(<SheetLayoutWorkspace {...props}/>)
  await user.click(screen.getByText('Generate layout'))
  await waitFor(() => expect(worker.postMessage).toHaveBeenCalled())
  await user.click(screen.getByText(/Cancel/))
  expect(worker.terminate).toHaveBeenCalled()
  await user.click(screen.getByText('Generate layout'))
  await waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(2))
  act(() => {worker.onmessage({data:{layout:nest(parts,defaultSheet)}})})
  await user.click(screen.getByLabelText('Inspect P01'))
  expect(screen.getByText(/Position/)).toBeVisible()
  expect(screen.getByText('All sheets SVG')).toBeVisible()
  await user.click(screen.getByText('Laser cutting · DXF'))
  expect(screen.getByLabelText('DXF toolpaths').querySelectorAll('path')).toHaveLength(6)
  await user.click(screen.getByText(/Back to layout/))
  expect(screen.getByText(/Position/)).toBeVisible()
  rerender(<SheetLayoutWorkspace {...props} sheet={{...defaultSheet,gap:10}}/>)
  expect(screen.queryByText('All sheets SVG')).toBeNull()
})
