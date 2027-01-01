import { useState } from 'react'
import { render,screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RibWorkspace from '../../src/sculpture-designer/RibWorkspace'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import { solid } from '../../src/sculpture-designer/solids'

jest.mock('../../src/sculpture-designer/RibViewport',() => () => null)
const model = solid('Cube',100)
function Example() {
  const [tabs,setTabs] = useState(defaultTabs)
  const [selected,select] = useState('')
  return <RibWorkspace {...{model,tabs,setTabs,selected,select}} exportOne={jest.fn()}/>
}
it('moves, removes and restores a rib',async () => {
  const user = userEvent.setup()
  render(<Example/>)
  await user.click(screen.getByLabelText('Generate ribs'))
  await user.type(screen.getByLabelText(/Position from model origin/),'10')
  await user.click(screen.getByText('Move'))
  expect(screen.getByText('RH01 · Y = 10.00 mm')).toBeVisible()
  await user.click(screen.getByText('Remove'))
  await user.click(screen.getByText('Restore RH01'))
  expect(screen.getByText('RH01 · Y = 0.00 mm')).toBeVisible()
})
