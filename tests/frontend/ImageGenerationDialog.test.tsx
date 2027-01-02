import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ImageGenerationDialog from '../../src/sculpture-designer/ImageGenerationDialog'
import { loadImage } from '../../src/sculpture-designer/imageLoader'
import { createImageWorker } from '../../src/sculpture-designer/imageWorker'
import { generateRelief } from '../../src/sculpture-designer/imageGeneration'
import { defaultImageSettings } from '../../src/sculpture-designer/imageSettings'
import type { ImageSource } from '../../src/sculpture-designer/imageLoader'

const source:ImageSource = {filename:'ramp.jpg',format:'JPEG',width:2,height:2,widthPixels:2,heightPixels:2,
  pixels:new Uint8ClampedArray([0,0,0,255,255,255,255,255,255,255,255,255,0,0,0,255])}

jest.mock('../../src/sculpture-designer/imageLoader',() => ({loadImage:jest.fn()}))
jest.mock('../../src/sculpture-designer/imageWorker',() => ({createImageWorker:jest.fn()}))
jest.mock('../../src/sculpture-designer/ImagePreview',() => () => null)
jest.mock('../../src/sculpture-designer/SculptureViewport',() => ({ReductionViewport:() => null}))

it('cancels work, rejects late previews and only accepts current settings',async () => {
  const user = userEvent.setup()
  const apply = jest.fn()
  const worker = {postMessage:jest.fn(),terminate:jest.fn(),onmessage:jest.fn()}
  jest.mocked(loadImage).mockResolvedValue(source)
  jest.mocked(createImageWorker).mockReturnValue(worker as unknown as Worker)
  render(<ImageGenerationDialog close={jest.fn()} apply={apply}/>)
  await user.upload(screen.getByLabelText(/Source image/),new File(['img'],'x.jpg'))
  const accept = screen.getByText('Accept model')
  const ready = {data:{result:generateRelief(source,defaultImageSettings)}}
  await user.click(screen.getByText('Generate'))
  await waitFor(() => expect(worker.postMessage).toHaveBeenCalled())
  await user.click(screen.getByText('Stop processing'))
  expect(worker.terminate).toHaveBeenCalledTimes(1)
  act(() => {worker.onmessage(ready)})
  expect(accept).toBeDisabled()
  await user.click(screen.getByText('Generate'))
  await waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(2))
  act(() => {worker.onmessage(ready)})
  expect(accept).toBeEnabled()
  await user.click(screen.getByLabelText('Invert depth'))
  expect(accept).toBeDisabled()
  await user.click(screen.getByText('Generate'))
  await waitFor(() => expect(worker.postMessage).toHaveBeenCalledTimes(3))
  const result = generateRelief(source,{...defaultImageSettings,invert:true})
  act(() => {worker.onmessage({data:{result}})})
  await user.click(accept)
  expect(apply).toHaveBeenCalledWith(result.design)
})
