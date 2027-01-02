// Recheck every imported document on the server, independent of the browser report.
function validateMesh(input, display, fabrication) {
  function requireValid(ok, message = 'Invalid imported mesh.') {
    if (!ok) throw Object.assign(new Error(message), {status:400})
  }
  const { filename, format, unit, modelType, mesh, options } = input
  const image = ['PNG','JPEG','WEBP'].includes(format)
  requireValid(modelType === 'Imported' && unit === 'mm' && (image || ['GLB','OBJ'].includes(format)) &&
    typeof filename === 'string' && filename.length <= 255 && !/[\\/]/.test(filename) &&
    !/\p{Cc}/u.test(filename) &&
    (filename.toUpperCase().endsWith('.'+format) || (format==='JPEG' && /\.jpg$/i.test(filename))), 'Invalid mesh source.')
  let generation
  if (image) {
    const {method,widthPixels:w,heightPixels:h,settings} = input.generation ?? {}
    const {width,depth,baseThickness,resolution,smoothing,invert} = settings ?? {}
    const dimension = v => Number.isFinite(v) && v>=.01 && v<=1e6
    requireValid(Number.isInteger(w) && Number.isInteger(h) && w>0 && h>0 && w*h<=40000000 &&
      dimension(width) && dimension(depth) && Number.isInteger(smoothing) && smoothing>=0 &&
      typeof invert==='boolean','Invalid image settings.')
    const clean = {width,depth,smoothing,invert}
    if (method==='Silhouette') {
      const {channel,threshold,tolerance,preserveOpenings,removeSpecks,allRegions} = settings
      requireValid(['Auto','Brightness','Alpha'].includes(channel) && Number.isInteger(threshold) &&
        threshold>=0 && threshold<=255 && smoothing<=5 && Number.isFinite(tolerance) &&
        tolerance>=0 && tolerance<width && [preserveOpenings,removeSpecks,allRegions].every(v => typeof v==='boolean'),
      'Invalid silhouette settings.')
      Object.assign(clean,{channel,threshold,tolerance,preserveOpenings,removeSpecks,allRegions})
    } else {
      requireValid(method==='Relief' && dimension(baseThickness) && dimension(width*h/w) &&
        depth+baseThickness<=1e6 && Number.isInteger(resolution) && resolution>=2 && resolution<=68 &&
        smoothing<=10,'Invalid image relief settings.')
      Object.assign(clean,{baseThickness,resolution})
    }
    generation = {method,widthPixels:w,heightPixels:h,settings:clean}
  } else requireValid(input.generation===undefined,'Unexpected image metadata.')
  const { center, mergeVertices, scale, units } = options ?? {}
  requireValid(typeof center === 'boolean' && typeof mergeVertices === 'boolean' &&
    Number.isFinite(scale) && scale > 0 && ['mm','cm','m','in'].includes(units),'Invalid import settings.')
  const { positions, triangles } = mesh ?? {}
  requireValid(Array.isArray(positions) && positions.length >= 3 && positions.length <= 30000 &&
    Array.isArray(triangles) && triangles.length > 0 && triangles.length <= 10000, 'Invalid mesh size.')
  const min = [Infinity,Infinity,Infinity]
  const max = [-Infinity,-Infinity,-Infinity]
  for (const p of positions) {
    requireValid(Array.isArray(p) && p.length === 3 && p.every(n => Number.isFinite(n) && Math.abs(n)<=1e9))
    for (let k=0;k<3;k++) {
      min[k] = Math.min(min[k],p[k])
      max[k] = Math.max(max[k],p[k])
    }
  }
  const span = Math.max(...max.map((v,i) => v-min[i]))
  requireValid(span >= 0.01 && span <= 1000000.001, 'Invalid mesh dimensions.')
  const faces = new Set()
  const directed = new Set()
  const owners = new Map()
  const referenced = new Set()
  for (const face of triangles) {
    requireValid(Array.isArray(face) && face.length === 3 &&
      face.every(i => Number.isInteger(i) && i>=0 && i<positions.length), 'Invalid triangle index.')
    const key = [...face].sort((a,b) => a-b).join(',')
    requireValid(!faces.has(key), 'Duplicate triangle.')
    faces.add(key)
    const [a,b,c] = face.map(i => positions[i])
    const [x,y,z] = b.map((v,i) => v-a[i])
    const [u,v,w] = c.map((value,i) => value-a[i])
    requireValid(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u) > span**2*1e-14,'Degenerate mesh triangle.')
    for (let i=0;i<3;i++) {
      referenced.add(face[i])
      const side = face[i]+':'+face[(i+1)%3]
      requireValid(!directed.has(side),'Non-manifold edge or inconsistent orientation.')
      directed.add(side)
      if (fabrication) {
        const a = face[i], b = face[(i+1)%3]
        const edge = Math.min(a,b)+':'+Math.max(a,b)
        if (!owners.has(edge)) owners.set(edge,[])
        owners.get(edge).push('P'+String(faces.size).padStart(2,'0'))
      }
    }
  }
  requireValid(referenced.size === positions.length,'Unreferenced mesh vertex.')
  if (image) {
    for (const [a,b,c] of triangles) {
      requireValid(directed.has(b+':'+a) && directed.has(c+':'+b) && directed.has(a+':'+c),
        'Image mesh must be closed.')
    }
  }
  if (fabrication) {
    const edges = [...owners.values()]
    for (const id of Object.keys(fabrication.tabs.gussets?.overrides ?? {})) {
      requireValid(edges[Number(id.slice(1,-2))-1]?.length === 2,'Invalid mesh gusset assignment.')
    }
    for (const [id,{owner}] of Object.entries(fabrication.tabs.overrides)) {
      const panels = edges[Number(id.slice(1))-1]
      requireValid(panels?.length === 2 && (!owner || panels.includes(owner)),'Invalid mesh tab assignment.')
    }
  }
  let simplification
  if (input.simplification !== undefined) {
    const { originalPanels, resultPanels, settings, estimatedPercent } = input.simplification ?? {}
    const { targetPanels, errorPercent, preserveBoundaries } = settings ?? {}
    requireValid(Number.isInteger(originalPanels) && originalPanels <= 100000 &&
      originalPanels > resultPanels && resultPanels === triangles.length &&
      Number.isInteger(targetPanels) && targetPanels > 0 && targetPanels <= 10000 && targetPanels < originalPanels &&
      Number.isFinite(errorPercent) && errorPercent >= 0 && errorPercent <= 100 &&
      Number.isFinite(estimatedPercent) && estimatedPercent >= 0 && estimatedPercent <= errorPercent + 1e-5 &&
      typeof preserveBoundaries === 'boolean','Invalid simplification metadata.')
    simplification = {originalPanels,resultPanels,estimatedPercent,settings:{targetPanels,errorPercent,preserveBoundaries}}
  }
  return { fabrication, geometryVersion:2, modelType, unit, filename, format, generation, mesh:{positions,triangles},
    options:{center,mergeVertices,scale,units}, display, simplification }
}

module.exports = validateMesh
