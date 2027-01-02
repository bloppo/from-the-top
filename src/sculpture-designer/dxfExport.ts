import { layers, order } from './dxfLayers'
import type { Drawing } from './toolPaths'

function metric(n:number) {
  if (!Number.isFinite(n)) throw new Error('Nonfinite DXF coordinate.')
  return n.toFixed(7)
}

// ASCII DXF 2000. Coordinates in the application are Y-down, DXF is Y-up.
export function dxfDocument({width,height,paths}:Drawing) {
  const lines:string[] = []
  const write = (...values:(string|number)[]) => {
    for (const v of values) lines.push(String(v))
  }
  let next = 256
  const handle = () => (next++).toString(16).toUpperCase()
  write(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,
    9,'$EXTMIN',10,0,20,0,30,0,9,'$EXTMAX',10,metric(width),20,metric(height),30,0,
    9,'$HANDSEED',5,(512+paths.length).toString(16).toUpperCase(),0,'ENDSEC')
  write(0,'SECTION',2,'TABLES')
  function table(name:string,id:string,count:number) {
    write(0,'TABLE',2,name,5,id,330,0,100,'AcDbSymbolTable',70,count)
  }
  function record(name:string,id:string,parent:string,type:string) {
    write(0,name,5,id,330,parent,100,'AcDbSymbolTableRecord',100,type)
  }
  table('LTYPE','1',1)
  record('LTYPE',handle(),'1','AcDbLinetypeTableRecord')
  write(2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB')
  const used = order.filter(layer => paths.some(p => p.layer===layer))
  table('LAYER','2',used.length+1)
  for (const layer of ['0',...used] as const) {
    record('LAYER',handle(),'2','AcDbLayerTableRecord')
    write(2,layer,70,0,62,layer==='0' ? 7 : layers[layer].index,6,'CONTINUOUS',290,layer==='REFERENCE' ? 0 : 1)
  }
  write(0,'ENDTAB')
  table('STYLE','3',1)
  record('STYLE',handle(),'3','AcDbTextStyleTableRecord')
  write(2,'STANDARD',70,0,40,0,41,1,50,0,71,0,42,2.5,3,'txt',4,'',0,'ENDTAB')
  table('BLOCK_RECORD','4',2)
  const spaces = [['10','*Model_Space'],['11','*Paper_Space']]
  for (const [id,name] of spaces) {
    record('BLOCK_RECORD',id,'4','AcDbBlockTableRecord')
    write(2,name)
  }
  write(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'BLOCKS')
  for (const [id,name] of spaces) {
    write(0,'BLOCK',5,handle(),330,id,100,'AcDbEntity',8,0,100,'AcDbBlockBegin',2,name,70,0,
      10,0,20,0,30,0,3,name,1,'',0,'ENDBLK',5,handle(),330,id,100,'AcDbEntity',8,0,100,'AcDbBlockEnd')
  }
  write(0,'ENDSEC',0,'SECTION',2,'ENTITIES')
  for (const {layer,points,closed,label} of paths) {
    write(0,label ? 'TEXT' : 'LWPOLYLINE',5,handle(),330,'10',100,'AcDbEntity',8,layer)
    if (label) {
      const x = metric(points[0].x), y = metric(height-points[0].y)
      write(100,'AcDbText',10,x,20,y,30,0,40,metric(label.size),1,label.text.replace(/[^A-Za-z0-9_-]/g,'_'),
        50,metric(-label.angle),7,'STANDARD',72,1,11,x,21,y,31,0,100,'AcDbText',73,2)
    } else {
      write(100,'AcDbPolyline',90,points.length,70,closed ? 1 : 0)
      for (const p of points) write(10,metric(p.x),20,metric(height-p.y))
    }
  }
  write(0,'ENDSEC',0,'EOF','')
  return lines.join('\r\n')
}
