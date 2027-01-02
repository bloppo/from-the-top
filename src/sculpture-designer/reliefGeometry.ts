import type { MeshGeometry, Point } from './types'

export function reliefGeometry(grid:{columns:number,rows:number,values:Float64Array},
  width:number,height:number,base:number):MeshGeometry {
  const {columns:w,rows:h,values} = grid
  const positions:Point[] = [], triangles:Point[] = []
  const depth = base+Math.max(...values)
  const back = -depth/2
  // Image rows run down. The relief faces +Z with the image top toward +Y.
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const a = y*w+x
    positions.push([width*(x/(w-1)-.5),height*(.5-y/(h-1)),back+base+values[a]])
    if (x<w-1 && y<h-1) triangles.push([a,a+w,a+1],[a+1,a+w,a+w+1])
  }
  const rim:number[] = []
  for (let y=0;y<h-1;y++) rim.push(y*w)
  for (let x=0;x<w-1;x++) rim.push((h-1)*w+x)
  for (let y=h-1;y>0;y--) rim.push(y*w+w-1)
  for (let x=w-1;x>0;x--) rim.push(x)
  // Shared rim vertices close the sides and a single fan closes the flat back.
  const center = positions.push([0,0,back])-1
  const lower = rim.map(i => positions.push([positions[i][0],positions[i][1],back])-1)
  rim.forEach((a,i) => {
    const j = (i+1)%rim.length
    triangles.push([rim[j],a,lower[i]],[rim[j],lower[i],lower[j]],[lower[j],lower[i],center])
  })
  return {positions,triangles}
}
