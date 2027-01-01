import type { Gusset } from './types'

export default function GussetPreview({item}:{item:Gusset}) {
  const {outline,width,height,contact,angle,relief} = item.geometry
  const scale = Math.min(180/width,100/height)
  return <svg viewBox="0 0 240 165" className="w-full rounded-lg bg-slate-50" aria-label="Gusset cutting preview"
    fontSize="11" textAnchor="middle" fill="#172554">
    <polygon points={outline.map(p => (120+p.x*scale)+','+(30+(p.y-outline[2].y)*scale)).join(' ')}
      stroke="#14532d" strokeWidth="1.5" fill={item.error ? '#fecaca' : item.warning ? '#fed7aa' : '#bbf7d0'}/>
    <text x="120" y="17">{angle.toFixed(2)}° · {contact} mm each side</text>
    <text x="120" y="151">{width.toFixed(2)} × {height.toFixed(2)} mm{relief > 0 && ' · relief '+relief}</text>
  </svg>
}
