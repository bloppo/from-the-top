import { useEffect, useRef } from 'react'
import { extents } from './toolPathValidation'
import type { BinaryMask } from './binaryMask'
import type { ContourRegion } from './types'

export default function SilhouettePreview({mask,regions}:{mask:BinaryMask,regions?:ContourRegion[]}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (regions) return
    const ctx=canvas.current?.getContext('2d')
    if (!ctx) return
    const data=ctx.createImageData(mask.width,mask.height)
    mask.bits.forEach((value,i) => {
      data.data.fill(value ? 0 : 255,i*4,i*4+3)
      data.data[i*4+3]=255
    })
    ctx.putImageData(data,0,0)
  },[mask,regions])
  if (!regions) return <div className="flex flex-1 flex-col justify-center gap-3 p-4 text-center">
    <canvas ref={canvas} width={mask.width} height={mask.height} aria-label="Binary mask"
      className="h-80 w-full object-contain [image-rendering:pixelated]"/>
    <p>Black pixels form the sculpture.</p>
  </div>
  const {x,y,width,height}=extents(regions.flatMap(r => r.outer))
  const pad=Math.max(width,height)*.04
  return <svg aria-label="Silhouette outline" className="min-h-64 w-full flex-1"
    viewBox={[x-pad,-y-height-pad,width+2*pad,height+2*pad].join(' ')}>
    {regions.map((region,i) => <path key={i} fillRule="evenodd" fill="#93c5fd" stroke="#e0f2fe" strokeWidth={1.5}
      vectorEffect="non-scaling-stroke" d={[region.outer,...region.holes].map(r =>
        'M'+r.map(p => p.x+','+(-p.y)).join('L')+'Z').join(' ')}/>)}
  </svg>
}
