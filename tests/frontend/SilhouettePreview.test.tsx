import { render,screen } from '@testing-library/react'
import SilhouettePreview from '../../src/sculpture-designer/SilhouettePreview'

it('renders openings using an even-odd outline',() => {
  const outer=[{x:0,y:0},{x:6,y:0},{x:6,y:6},{x:0,y:6}]
  const holes=[[{x:1,y:1},{x:2,y:3},{x:3,y:1}]]
  render(<SilhouettePreview regions={[{outer,holes}]} mask={{width:1,height:1,bits:new Uint8Array([1]),selected:1,alpha:false}}/>)
  const path=screen.getByLabelText('Silhouette outline').querySelector('path')
  expect(path).toHaveAttribute('fill-rule','evenodd')
  expect(path?.getAttribute('d')?.match(/Z/g)).toHaveLength(2)
})
