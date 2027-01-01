import { Matrix4, Quaternion, ShapeUtils, Vector2, Vector3 } from 'three'
import type { MeshGeometry, Point } from './types'

export const fileLimit = 10_000_000

function check(ok: unknown, message = 'Invalid mesh data.'): asserts ok {
  if (!ok) throw new Error(message)
}

function builder() {
  const positions: Point[] = []
  const triangles: Point[] = []
  function vertex(point: Point) {
    check(point.every(Number.isFinite), 'Non-finite vertex coordinate.')
    check(positions.length < 30000, 'More than 30,000 referenced vertices.')
    return positions.push(point)-1
  }
  function face(a: number,b: number,c: number) {
    check(triangles.length < 10000, 'More than 10,000 triangles. Simplify the mesh before importing.')
    triangles.push([a,b,c])
  }
  function result(): MeshGeometry {
    check(triangles.length, 'No triangle surfaces found.')
    return {positions,triangles}
  }
  return {vertex,face,result}
}

export function parseOBJ(text: string) {
  const points: Point[] = []
  const used = new Map<number,number>()
  const output = builder()
  function index(v: number) {
    const prior = used.get(v)
    if (prior !== undefined) return prior
    const value = output.vertex(points[v])
    used.set(v,value)
    return value
  }
  for (const line of text.split(/\r?\n/)) {
    const [kind,...fields] = line.split('#',1)[0].trim().split(/\s+/)
    if (kind === 'v') {
      const [x,y,z] = fields.map(Number)
      check([x,y,z].every(Number.isFinite), 'Invalid OBJ vertex.')
      check(points.length < 100000, 'Too many OBJ vertices.')
      points.push([x,y,z])
    }
    if (kind !== 'f') continue
    check(fields.length >= 3 && fields.length <= 1024,'OBJ faces require 3 to 1,024 vertices.')
    const ids = fields.map(field => {
      const n = Number(field.split('/')[0])
      const i = n < 0 ? points.length+n : n-1
      check(Number.isInteger(i) && i>=0 && i<points.length, 'Invalid OBJ vertex index.')
      return i
    })
    if (ids.length === 3) {
      output.face(index(ids[0]),index(ids[1]),index(ids[2]))
      continue
    }
    // Project the polygon to its dominant plane before ear clipping concave outlines.
    const vertices = ids.map(i => new Vector3(...points[i]))
    const normal = new Vector3()
    vertices.forEach((p,i) => normal.add(new Vector3().crossVectors(p,vertices[(i+1)%ids.length])))
    const axes = normal.toArray().map(Math.abs)
    const axis = axes.indexOf(Math.max(...axes))
    const contour = vertices.map(p => new Vector2(p.getComponent((axis+1)%3),p.getComponent((axis+2)%3)))
    const pieces = ShapeUtils.triangulateShape(contour,[])
    check(pieces.length === ids.length-2,'Cannot triangulate this OBJ polygon.')
    for (const [a,b,c] of pieces) {
      const flip = normal.getComponent(axis) < 0
      output.face(index(ids[a]),index(ids[flip?c:b]),index(ids[flip?b:c]))
    }
  }
  return output.result()
}

type Accessor = { bufferView: number, byteOffset?: number, count: number, type: string,
  componentType: number, sparse?: unknown, normalized?: boolean }
type NodeData = { children?: number[], mesh?: number, matrix?: number[], translation?: number[],
  rotation?: number[], scale?: number[], skin?: number, extensions?: unknown }
type GLB = {
  asset: {version:string}, buffers: {byteLength:number,uri?:string}[], images?: {uri?:string}[]
  scenes: {nodes:number[]}[], scene?: number, nodes: NodeData[], accessors: Accessor[]
  meshes: {primitives: {attributes:{POSITION:number}, indices?:number, mode?:number, targets?:unknown, extensions?:unknown}[]}[]
  bufferViews: {buffer:number,byteOffset?:number,byteLength:number,byteStride?:number,extensions?:unknown}[]
  extensionsRequired?: string[], animations?: unknown[], skins?: unknown[]
}

function natural(n: number) {
  return Number.isSafeInteger(n) && n >= 0
}

export function parseGLB(bytes: ArrayBuffer) {
  const view = new DataView(bytes)
  const word = (at: number) => view.getUint32(at,true)
  check(bytes.byteLength >= 28 && word(0) === 0x46546c67 && word(4) === 2 &&
    word(8) === bytes.byteLength && word(16) === 0x4e4f534a,'Expected a binary glTF 2.0 file.')
  const bin = 20 + word(12)
  check(bin%4 === 0 && bin+8 <= bytes.byteLength && word(bin+4) === 0x004e4942 &&
    bin+8+word(bin) === bytes.byteLength,'Missing or invalid embedded GLB buffer.')
  const doc: GLB = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,word(12))))
  check(doc.asset?.version === '2.0' && doc.buffers?.length === 1 && doc.buffers[0].uri === undefined &&
    !doc.images?.some(i => i.uri !== undefined),'Only self-contained GLB 2.0 files are supported.')
  check(!doc.animations?.length && !doc.skins?.length && !doc.extensionsRequired?.length,
    'Animated, skinned or extension-dependent GLB files are unsupported.')
  const total = doc.buffers[0].byteLength
  check(natural(total) && total <= word(bin))
  function accessor(id: number, position: boolean) {
    const a = doc.accessors[id]
    check(natural(id) && a && !a.sparse && !a.normalized && natural(a.bufferView) &&
      natural(a.count) && a.count > 0 && a.count <= 100000,'Unsupported GLB accessor.')
    const v = doc.bufferViews[a.bufferView]
    check(v && !v.extensions && v.buffer === 0 && natural(v.byteLength))
    const type = a.componentType
    check(position ? a.type === 'VEC3' && type === 5126 :
      a.type === 'SCALAR' && [5121,5123,5125].includes(type), 'Unsupported GLB position or index type.')
    const width = position ? 12 : type === 5121 ? 1 : type === 5123 ? 2 : 4
    const stride = v.byteStride ?? width
    const start = v.byteOffset ?? 0
    const offset = a.byteOffset ?? 0
    check(natural(start) && natural(offset) && natural(stride) && stride >= width &&
      start+v.byteLength <= total && offset+(a.count-1)*stride+width <= v.byteLength,'GLB buffer bounds exceeded.')
    const at = (i:number) => bin+8+start+offset+i*stride
    return { count:a.count, at, index:(i:number) => type===5121 ? view.getUint8(at(i)) :
      type===5123 ? view.getUint16(at(i),true) : word(at(i)) }
  }
  const output = builder()
  const seen = new Set<number>()
  function visit(id: number, parent: Matrix4, depth: number) {
    const node = doc.nodes[id]
    check(natural(id) && node && !seen.has(id) && depth<128 && seen.size<10000,'Invalid GLB node hierarchy.')
    seen.add(id)
    check(node.skin === undefined && !node.extensions,'Unsupported GLB node extension or skin.')
    const vector = (values: number[], size: number) => {
      check(Array.isArray(values) && values.length===size && values.every(Number.isFinite),'Invalid node transform.')
      return values
    }
    const local = node.matrix ? new Matrix4().fromArray(vector(node.matrix,16)) : new Matrix4().compose(
      new Vector3().fromArray(vector(node.translation ?? [0,0,0],3)),
      new Quaternion().fromArray(vector(node.rotation ?? [0,0,0,1],4)),
      new Vector3().fromArray(vector(node.scale ?? [1,1,1],3)))
    const world = parent.clone().multiply(local)
    const flip = world.determinant() < 0
    if (node.mesh !== undefined) {
      check(natural(node.mesh) && doc.meshes[node.mesh])
      const used = new Map<number,Map<number,number>>()
      for (const p of doc.meshes[node.mesh].primitives) {
        check((p.mode ?? 4) === 4 && !p.targets && !p.extensions,'Only static, uncompressed GLB triangle lists are supported.')
        const key = p.attributes.POSITION
        const positions = accessor(key,true)
        const indices = p.indices === undefined ? undefined : accessor(p.indices,false)
        const count = indices?.count ?? positions.count
        check(count%3 === 0 && count <= 30000,'Expected at most 10,000 complete triangles.')
        const cache = used.get(key) ?? new Map<number,number>()
        used.set(key,cache)
        const read = (i:number) => {
          const j = indices ? indices.index(i) : i
          check(j < positions.count,'Invalid GLB vertex index.')
          const prior = cache.get(j)
          if (prior !== undefined) return prior
          const at = positions.at(j)
          const point = new Vector3(view.getFloat32(at,true),view.getFloat32(at+4,true),view.getFloat32(at+8,true))
          const result = output.vertex(point.applyMatrix4(world).toArray())
          cache.set(j,result)
          return result
        }
        for (let i=0;i<count;i+=3) output.face(read(i),read(i+(flip?2:1)),read(i+(flip?1:2)))
      }
    }
    for (const child of node.children ?? []) visit(child,world,depth+1)
  }
  for (const root of doc.scenes[doc.scene ?? 0].nodes) visit(root,new Matrix4(),0)
  return output.result()
}

export async function readMesh(file: File) {
  check(file.size > 0 && file.size <= fileLimit, 'Choose a nonempty file up to 10 MB.')
  check(/\.(obj|glb)$/i.test(file.name) && file.name.length <= 255 && !/[\\/\p{Cc}]/u.test(file.name),
    'Choose a valid OBJ or GLB filename.')
  const format = /\.obj$/i.test(file.name) ? 'OBJ' as const : 'GLB' as const
  const raw = format === 'OBJ' ? parseOBJ(await file.text()) : parseGLB(await file.arrayBuffer())
  return {raw,format,filename:file.name}
}
