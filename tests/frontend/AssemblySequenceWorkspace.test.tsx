import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AssemblySequenceWorkspace from '../../src/sculpture-designer/AssemblySequenceWorkspace'
import { solid } from '../../src/sculpture-designer/solids'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'

jest.mock('../../src/sculpture-designer/AssemblyAnimation',() => () => null)
it('chooses a root, moves between steps and restarts',async () => {
  const user = userEvent.setup()
  const model = solid('Icosahedron',100)
  render(<AssemblySequenceWorkspace model={model} graph={buildAssemblyGraph(model)}/>)
  await user.selectOptions(screen.getByLabelText('Starting panel'),'P04')
  expect(screen.getByRole('heading')).toHaveTextContent('Start with P04')
  await user.click(screen.getByLabelText('Next step'))
  expect(screen.getByText('Interior angle 138.19°.')).toBeVisible()
  await user.click(screen.getByLabelText('Restart sequence'))
  expect(screen.getByLabelText('Assembly step')).toHaveValue('1')
  await user.click(screen.getByLabelText('Exploded view'))
  expect(screen.getByLabelText('Exploded view')).toBeChecked()
})
