import { render,screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { defaultTabs } from '../../src/sculpture-designer/tabAssignment'
import TabControls from '../../src/sculpture-designer/TabControls'

it('starts disabled and changes shape without changing depth',async () => {
  const change = jest.fn(), user = userEvent.setup()
  const {rerender} = render(<TabControls settings={defaultTabs.settings} change={change}/>)
  await user.click(screen.getByLabelText('Generate tabs'))
  rerender(<TabControls settings={change.mock.calls[0][0]} change={change}/>)
  await user.selectOptions(screen.getByLabelText('Tab shape'),'Rectangular')
  expect(change).toHaveBeenLastCalledWith(expect.objectContaining({shape:'Rectangular',depth:10,enabled:true}))
})
