import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { solid } from '../../src/sculpture-designer/solids'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import GussetWorkspace from '../../src/sculpture-designer/GussetWorkspace'

jest.mock('../../src/sculpture-designer/GussetViewport',() => () => null)
const model = solid('Icosahedron',100)
function Example() {
  const [tabs,setTabs] = useState(defaultTabs)
  const [selected,select] = useState('')
  return <GussetWorkspace {...{model,tabs,setTabs,selected,select}} exportOne={jest.fn()}/>
}
it('moves, removes and restores a single gusset',async () => {
  const user = userEvent.setup()
  render(<Example/>)
  await user.click(screen.getByLabelText('Generate gussets'))
  expect(screen.getByText('30 gussets · 1 pattern')).toBeVisible()
  await user.type(screen.getByLabelText('Station (mm)'),'45')
  await user.click(screen.getByText('Move'))
  expect(screen.getByText(/Station 45.00/)).toBeVisible()
  await user.click(screen.getByText('Remove'))
  expect(screen.getByText('29 gussets · 1 pattern')).toBeVisible()
  await user.selectOptions(screen.getByLabelText('Gusset inventory'),'Removed')
  await user.click(screen.getByText('Restore G01-1'))
  expect(screen.getByText('30 gussets · 1 pattern')).toBeVisible()
})
