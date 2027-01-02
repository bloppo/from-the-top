import { useEffect, useRef } from 'react'
import type { ImageSource } from './imageLoader'

export default function ImagePreview({source}:{source:ImageSource}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const frame = ctx.createImageData(source.width,source.height)
    frame.data.set(source.pixels)
    ctx.putImageData(frame,0,0)
  },[source])
  return <figure>
    <canvas ref={canvas} width={source.width} height={source.height} aria-label="Source image"
      className="h-28 w-full rounded-lg bg-slate-100 object-contain"/>
    <figcaption className="mt-1 break-all text-xs">{source.filename} · {source.widthPixels} × {source.heightPixels} px</figcaption>
  </figure>
}
