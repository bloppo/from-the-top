import type { CuttingPattern, ExportSettings } from './types'

const colors = {Mountain:'#2563eb',Valley:'#ea580c',Flat:'#15803d'}
const escapeXml = (s:string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')

export function drawing(p:CuttingPattern,settings:ExportSettings):string {
  if (p.placements) return p.placements.map(({cut,transform}) =>
    '<g transform="'+transform+'">'+drawing(cut,settings)+'</g>').join('')
  const paths = [...(p.holes ?? []),p.outline].map(points =>
    '<path d="M'+points.map(v => v.x+','+v.y).join(' L')+' Z"/>').join('')
  const lines = settings.foldLines ? p.folds.map(({start:a,end:b,direction}) =>
    `<path d="M${a.x},${a.y} L${b.x},${b.y}" stroke="${colors[direction]}"/>`).join('') : ''
  const size = p.gusset ? Math.min(2.4,p.height/6,p.width/23) : Math.min(3,Math.min(p.width,p.height)/20)
  const labels = p.annotations.map(({point:{x,y},angle,text}) =>
    `<text transform="translate(${x} ${y}) rotate(${angle})">${escapeXml(text)}</text>`).join('')
  return `<g data-layer="cut" fill="none" stroke="black" stroke-width="0.2">${paths}</g>
    <g data-layer="fold" fill="none" stroke-width="0.2" stroke-dasharray="2 1">${lines}</g>
    <g data-layer="annotations" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="${size}" fill="#374151">${labels}</g>`
}

export function svgDocument(patterns:CuttingPattern[],settings:ExportSettings) {
  if (!patterns.length) throw new Error('Select a pattern.')
  const width = patterns.reduce((w,p) => Math.max(w,p.width+2),0)
  let height = 0
  const body = patterns.map(p => {
    const y = height+1
    height += p.height+2
    return `<g id="${p.panel.id}" transform="translate(1 ${y})"><title>${p.code} × ${p.quantity}${p.rib ? ' · '+p.rib.thickness+' mm stock' : p.gusset ? ' · '+p.gusset.edge.id+' · '+p.gusset.thickness+' mm stock' : ''}</title>${drawing(p,settings)}</g>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 ${width} ${height}">${body}</svg>`
}

export function downloadSvg(patterns:CuttingPattern[],settings:ExportSettings) {
  saveSvg(svgDocument(patterns,settings),patterns.length === 1 ? patterns[0].code+'-'+patterns[0].panel.id : 'sculpture-patterns')
}

export function saveSvg(documentText:string,name:string) {
  const blob = new Blob([documentText],{type:'image/svg+xml;charset=utf-8'})
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name+'.svg'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url),30000)
}
