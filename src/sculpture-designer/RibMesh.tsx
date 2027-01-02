import { useMemo } from 'react'
import { DoubleSide, Matrix4, Path, Shape, Vector2, Vector3 } from 'three'
import { bounds, diameter } from './geometry'
import { PanelLabel } from './SculptureMesh'
import type { Rib, Sculpture } from './types'

type Props = {model:Sculpture,items:Rib[],selected?:string,labels:boolean,select:(id:string) => void,isolated:boolean,separation:number}
const axis = [new Vector3(1,0,0),new Vector3(0,1,0),new Vector3(0,0,1)]

export default function RibMesh({model,items,selected,labels,select,isolated,separation,tint,spread=0,ghost=false}:
  Props & {tint?:string,spread?:number,ghost?:boolean}) {
  const parts = useMemo(() => {
    const origin = model.report ? new Vector3(...bounds(model.vertices.map(v => v.position)).center) : new Vector3()
    const radius = model.report ? model.vertices.reduce((r,v) => Math.max(r,new Vector3(...v.position).distanceTo(origin)),0) : diameter(model)/2
    const unit = 1/(radius*(1+separation/100))
    return items.filter(r => r.paths.length && r.area > 0).map(r => {
      const local = r.paths.map(path => path.map(p => new Vector2((p.x-origin.getComponent(r.u))*unit,(p.y-origin.getComponent(r.v))*unit)))
      const shape = new Shape(local[0])
      shape.holes = local.slice(1).map(path => new Path(path))
      const normal = new Vector3().crossVectors(axis[r.u],axis[r.v])
      const center = axis[r.axis].clone().multiplyScalar((r.station-origin.getComponent(r.axis))*unit)
      const depth = r.thickness*unit
      const matrix = new Matrix4().makeBasis(axis[r.u],axis[r.v],normal).setPosition(center.clone().addScaledVector(normal,-depth/2))
      const label = center.clone().addScaledVector(axis[r.u],local[0][0].x).addScaledVector(axis[r.v],local[0][0].y)
      return {r,shape,matrix,label,options:{depth,bevelEnabled:false}}
    })
  },[model,items,separation])
  return <>{parts.map(({r,shape,matrix,label,options}) => isolated && r.id !== selected ? null :
    <group key={r.id} position={axis[r.axis].clone().multiplyScalar(r.station<0 ? -spread : spread)}>
      <mesh matrixAutoUpdate={false} matrix={matrix} onClick={e => {
        e.stopPropagation()
        if (e.delta < 5 && e.button === 0) select(r.id)
      }}>
        <extrudeGeometry args={[shape,options]}/>
        <meshStandardMaterial side={DoubleSide} transparent={ghost} opacity={ghost ? .2 : 1} depthWrite={!ghost}
          color={tint ?? (r.issues.length ? '#ef4444' : r.warnings.length ? '#fb923c' : r.id === selected ? '#facc15' : '#14b8a6')}/>
      </mesh>
      {labels && (parts.length <= 30 || selected === r.id) && <PanelLabel panel={{id:r.id}} center={label}/>}
    </group>)}</>
}
