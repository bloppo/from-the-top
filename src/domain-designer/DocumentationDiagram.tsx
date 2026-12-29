import { useMemo } from 'react'
import { arrange, width, height } from './diagramLayout'
import { labels } from './types'
import type { Specification } from './documentationModel'

type Diagram = Specification['diagrams'][number]
const colors: Record<string, string> = {
  aggregate: '#ede9fe', entity: '#dbeafe', valueObject: '#ccfbf1', command: '#e0f2fe',
  behavior: '#dcfce7', event: '#ffedd5', rule: '#fef3c7',
}

export default function DocumentationDiagram({ diagram }: { diagram: Diagram }) {
  const points = useMemo(() => arrange(diagram), [diagram])
  if (!diagram.items.length) return null
  const w = Math.max(...Object.values(points).map(p => p.x)) + width + 24
  const h = Math.max(...Object.values(points).map(p => p.y)) + height + 24
  const marker = 'arrow-' + diagram.view
  return <figure>
    <figcaption>{diagram.title}</figcaption>
    <svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label={diagram.title}
      viewBox={'0 0 ' + w + ' ' + h} fontFamily="Arial, sans-serif" fill="#0f172a">
      <defs><marker id={marker} markerWidth="7" markerHeight="6" refX="7" refY="3" orient="auto">
        <path d="M0 0 L7 3 L0 6 Z" fill="#476591" />
      </marker></defs>
      {diagram.edges.map(e => {
        const start = points[e.source], end = points[e.target]
        const x = start.x + width, y = start.y + height / 2, last = end.y + height / 2
        const mid = (x + end.x) / 2
        return <g key={e.id}>
          <path d={`M${x} ${y} C${mid} ${y} ${mid} ${last} ${end.x} ${last}`} fill="none"
            stroke="#476591" strokeWidth="2" markerEnd={'url(#' + marker + ')'} />
          {!e.ownership && <text x={mid} y={(y + last) / 2 - 4} fontSize="12" textAnchor="middle"
            stroke="white" strokeWidth="4" paintOrder="stroke">{e.label}</text>}
        </g>
      })}
      {diagram.items.map(m => <a key={m.id} href={'#record-' + m.id}>
        <title>{m.name}</title>
        <g transform={`translate(${points[m.id].x} ${points[m.id].y})`}>
          <rect width={width} height={height} rx="10" stroke="#94a3b8" fill={colors[m.kind] ?? '#f1f5f9'} />
          <text x="12" y="25" fontSize="14">{m.rootFor ? 'Aggregate root' : labels[m.kind]}</text>
          <text x="12" y="54" fontWeight="bold" fontSize="16">
            {m.name.length > 21 ? m.name.slice(0, 20) + '…' : m.name}
          </text>
        </g>
      </a>)}
    </svg>
  </figure>
}
