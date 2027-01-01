import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SimplificationControls from '../../src/sculpture-designer/SimplificationControls'
import type { MeshGeometry } from '../../src/sculpture-designer/types'

const mockTerminate = jest.fn()
jest.mock('../../src/sculpture-designer/simplification.worker?worker', () => ({
  __esModule:true,
  default: class {
    onmessage!: (event: unknown) => void
    terminate = mockTerminate
    postMessage({settings}: {settings: unknown}) {
      const measures = {area:100,volume:null,shortest:1,longest:10,boundaries:20,vertices:60}
      this.onmessage({data:{result:{metadata:{settings,estimatedPercent:0.3},
        before:{...measures,panels:200},after:{...measures,panels:52}}}})
    }
  },
}),{virtual:true})
jest.mock('../../src/sculpture-designer/SculptureViewport', () => ({ReductionViewport: () => <div>Viewer</div>}))

it('protects the source until Apply, supports presets, comparison and cancellation', async () => {
  const user = userEvent.setup()
  const apply = jest.fn()
  const mesh: MeshGeometry = {positions:[],triangles:Array(200).fill([0,1,2])}
  render(<SimplificationControls mesh={mesh} apply={apply}/>)
  await user.clear(screen.getByLabelText('Target panels'))
  expect(screen.getByText('Preview simplification')).toBeDisabled()
  await user.click(screen.getByText('50'))
  await user.click(screen.getByText('Preview simplification'))
  const dialog = within(await screen.findByRole('dialog'))
  expect(await dialog.findByText(/Requested 50 panels/)).toBeVisible()
  const toggle = dialog.getByRole('button',{name:'Original'})
  await user.click(toggle)
  expect(toggle).toHaveAttribute('aria-pressed','true')
  await user.click(dialog.getByText('Cancel'))
  expect(apply).not.toHaveBeenCalled()
  expect(mockTerminate).toHaveBeenCalled()
  await user.click(screen.getByText('Preview simplification'))
  await screen.findByText('Viewer')
  await user.click(screen.getByText('Apply'))
  expect(apply).toHaveBeenCalledTimes(1)
})
