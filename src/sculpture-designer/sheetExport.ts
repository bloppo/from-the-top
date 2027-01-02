import { drawing } from './svgExport'
import type { CuttingPattern, ExportSettings, NestingSettings } from './types'
import type { StockSheet } from './sheetValidation'

export function sheetPatterns(sheets:StockSheet[],s:NestingSettings):CuttingPattern[] {
  return sheets.map(({items,used,stock},i) => ({
    code:'Sheet '+(i+1),quantity:1,panel:{id:stock,area:used},width:s.width,height:s.height,
    placements:items.map(({cut,transform}) => ({cut,transform})),outline:[],folds:[],annotations:[]
  }))
}

export function sheetSvg(patterns:CuttingPattern[],o:ExportSettings) {
  const {width,height} = patterns[0]
  const total = patterns.length*height
  const groups = patterns.map((p,i) => {
    const title = (p.code+' · '+p.panel.id).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    return '<g id="sheet-'+(i+1)+'" transform="translate(0 '+i*height+')"><title>'+title+'</title>'+drawing(p,o)+'</g>'
  })
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'mm" height="'+total+'mm" viewBox="0 0 '+width+' '+total+'">'+groups.join('')+'</svg>'
}
