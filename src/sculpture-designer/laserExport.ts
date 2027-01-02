import { strToU8, zipSync } from 'fflate'
import { dxfDocument } from './dxfExport'
import type { Drawing } from './toolPaths'

function filename(doc:Drawing) {
  return doc.name.replace(/[^a-zA-Z0-9_-]/g,'-')+(doc.quantity>1 ? '-qty-'+doc.quantity : '')+'.dxf'
}

export function laserArchive(docs:Drawing[]) {
  const entries:Record<string,Uint8Array> = {}
  const manifest = ['File,Quantity,Stock,Width mm,Height mm']
  docs.forEach((doc,i) => {
    const name = (i+1)+'-'+filename(doc)
    entries[name] = strToU8(dxfDocument(doc))
    manifest.push([name,doc.quantity,doc.stock ?? '',doc.width,doc.height].join(','))
  })
  entries['inventory.csv'] = strToU8(manifest.join('\r\n'))
  return zipSync(entries,{level:3})
}

export function downloadLaser(docs:Drawing[],single?:Drawing) {
  const blob = single ? new Blob([dxfDocument(single)],{type:'application/dxf'}) :
    new Blob([new Uint8Array(laserArchive(docs))],{type:'application/zip'})
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = single ? filename(single) : 'sculpture-dxf.zip'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href),30000)
}
