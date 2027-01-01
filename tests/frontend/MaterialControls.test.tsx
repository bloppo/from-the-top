import { render,screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MaterialControls from '../../src/sculpture-designer/MaterialControls'
import { defaultMaterial } from '../../src/sculpture-designer/materialProfiles'

it('shows the tabs prerequisite and changes editable stock estimates',async () => {
  const user = userEvent.setup(), change = jest.fn()
  render(<MaterialControls material={{...defaultMaterial,enabled:true}} change={change} tabsEnabled={false}/>)
  expect(screen.getByText(/Enable Generate tabs/)).toBeVisible()
  await user.selectOptions(screen.getByLabelText('Material profile'),'Aluminum')
  expect(change).toHaveBeenCalledWith(expect.objectContaining({thickness:1,name:'Aluminum',enabled:true}))
})
