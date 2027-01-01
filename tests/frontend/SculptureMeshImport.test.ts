/** @jest-environment node */
import { parseGLB, parseOBJ, readMesh } from '../../src/sculpture-designer/meshImport'
import { normalizeMesh } from '../../src/sculpture-designer/meshNormalization'

function glb(extra = {}, indices = [0,1,2]) {
  const json = JSON.stringify({ asset:{version:'2.0'}, buffers:[{byteLength:42}],
    bufferViews:[{buffer:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:6}],
    accessors:[{bufferView:0,count:3,type:'VEC3',componentType:5126},
      {bufferView:1,count:3,type:'SCALAR',componentType:5123}],
    meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],
    scenes:[{nodes:[0]}],nodes:[{translation:[1,2,3],children:[1,2]},{mesh:0},{mesh:0,scale:[-1,1,1]}],...extra })
  const size = Math.ceil(json.length/4)*4
  const file = new ArrayBuffer(28+size+44)
  new Uint32Array(file,0,5).set([0x46546c67,2,file.byteLength,size,0x4e4f534a])
  new Uint8Array(file,20,size).set(new TextEncoder().encode(json.padEnd(size)))
  new Uint32Array(file,20+size,2).set([44,0x004e4942])
  new Float32Array(file,28+size,9).set([0,0,0,1,0,0,0,1,0])
  new Uint16Array(file,64+size,3).set(indices)
  return file
}

it('reads indexed GLB primitives with parent and mirrored transforms', () => {
  const mesh = parseGLB(glb())
  expect(mesh.triangles).toHaveLength(2)
  expect(mesh.positions).toEqual([[1,2,3],[2,2,3],[1,3,3],[1,2,3],[1,3,3],[0,2,3]])
})

it('rejects malformed, external, animated and oversized sources', async () => {
  expect(() => parseGLB(glb({},[0,1,9]))).toThrow(/index/)
  expect(() => parseGLB(glb({buffers:[{uri:'other.bin',byteLength:42}]}))).toThrow(/self-contained/)
  expect(() => parseGLB(glb({animations:[{}]}))).toThrow(/Animated/)
  expect(() => parseGLB(glb({nodes:[{children:[0]}]}))).toThrow(/hierarchy/)
  expect(() => parseGLB(new ArrayBuffer(20))).toThrow()
  expect(() => parseOBJ('v 0 0 0\nf 1 2 3')).toThrow(/index/)
  await expect(readMesh({size:25000001,name:'large.obj'} as File)).rejects.toThrow(/25 MB/)
})

it('reads meshes larger than the working limit but caps source triangles', () => {
  const vertices = 'v 0 0 0\nv 1 0 0\nv 0 1 0\n'
  const face = 'f 1 2 3\n'
  expect(parseOBJ(vertices+face.repeat(10001)).triangles).toHaveLength(10001)
  expect(() => parseOBJ(vertices+face.repeat(100001))).toThrow(/100,000/)
})

it('triangulates concave faces, supports negative indices and converts units', () => {
  const raw = parseOBJ('v 0 0 0\nv 2 0 0\nv 2 2 0\nv 1 1 0\nv 0 2 0\nf -5/1 -4/2 -3/3 -2/4 -1/5')
  const {mesh,report} = normalizeMesh(raw,{center:true,mergeVertices:true,units:'cm',scale:2})
  expect(mesh.triangles).toHaveLength(3)
  expect(mesh.positions).toContainEqual([-20,-20,0])
  expect(report.boundaryEdges).toBe(5)
  expect(report.volumeAvailable).toBe(false)
})
