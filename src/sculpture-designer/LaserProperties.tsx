import { layers, order } from './dxfLayers'
import { downloadLaser } from './laserExport'
import type { Drawing } from './toolPaths'
import type { LaserCutSettings } from './types'

export default function LaserProperties({docs,doc,settings:s}:{docs:Drawing[],doc:Drawing,settings:LaserCutSettings}) {
  const button = 'w-full rounded-md bg-blue-800 p-2 text-white'
  return <aside className="space-y-3 overflow-auto rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="font-semibold">{doc.name} · Qty {doc.quantity}</h2>
    {doc.stock && <p>{doc.stock}</p>}
    <p>{doc.width.toFixed(2)} × {doc.height.toFixed(2)} mm</p>
    <p className="rounded bg-emerald-50 p-2 text-emerald-900">Geometry checked · {docs.length} {docs.length===1 ? 'drawing' : 'drawings'}</p>
    {order.map(layer => {
      const count = doc.paths.filter(p => p.layer===layer).length
      return count ? <p key={layer}><span className="mr-2 inline-block size-3 rounded-sm"
        style={{backgroundColor:layers[layer].color}}/>{layers[layer].label} · {count}</p> : null
    })}
    {(!s.exterior || !s.interior) && <p className="text-amber-900">Some cut layers are disabled.</p>}
    {s.reference && doc.stock && <p className="text-amber-900">Exclude REFERENCE from cutting.</p>}
    <button className={button} onClick={() => downloadLaser(docs,doc)}>Download DXF</button>
    <button className={button} onClick={() => downloadLaser(docs)}>Download all ZIP</button>
    <p>Check scale, layer assignments and cut order after import. Interior paths are listed first among cuts.</p>
    {(s.panelIds || s.edgeIds) && <p>Labels use DXF TEXT. Check font support and fit after import.</p>}
  </aside>
}
