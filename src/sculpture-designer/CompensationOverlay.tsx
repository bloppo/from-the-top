import type { Point2D } from './types'

export default function CompensationOverlay({outline,project}:{outline:Point2D[],project:(p:Point2D) => Point2D}) {
  return <polygon aria-label="Original cutting outline" pointerEvents="none"
    points={outline.map(project).map(p => p.x+','+p.y).join(' ')}
    fill="none" stroke="#64748b" strokeWidth="1.5" strokeDasharray="5 4"/>
}
