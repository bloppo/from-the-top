import { localPaths } from './ribPatterns'
import type { Rib } from './types'

export default function RibPreview({rib:r}:{rib:Rib}) {
  if (!r.paths.length || !(r.width > 0 && r.height > 0)) return null
  const scale = Math.min(212/r.width,138/r.height)
  const path = localPaths(r).map(points => 'M'+points.map(p =>
    (120+(p.x-r.width/2)*scale)+','+(81+(p.y-r.height/2)*scale)).join('L')+'Z').join(' ')
  return <svg viewBox="0 0 240 180" className="w-full rounded-lg bg-slate-50" aria-label="Rib cutting preview">
    <path d={path} stroke="#1e3a8a" strokeWidth="1.3" fillRule="evenodd"
      fill={r.issues.length ? '#fecaca' : r.warnings.length ? '#fed7aa' : '#99f6e4'}/>
    <text x="120" y="172" fontSize="12" textAnchor="middle">{r.width.toFixed(2)} × {r.height.toFixed(2)} mm</text>
  </svg>
}
