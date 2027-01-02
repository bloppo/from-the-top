import { Vector3 } from 'three'
import { motion } from '../../src/sculpture-designer/assemblyMotion'
import { assemblyPlan } from '../../src/sculpture-designer/assemblyPlan'
import { solid } from '../../src/sculpture-designer/solids'
import { buildAssemblyGraph } from '../../src/sculpture-designer/assemblyGraph'

it('holds the hinge fixed and rotates from the neighbor plane into final orientation',() => {
  const plan = assemblyPlan(buildAssemblyGraph(solid('Icosahedron',100)),'P02')
  const step = plan.steps[1]
  const pose = motion(step,0)
  if (!pose.axis) throw Error('Missing hinge')
  const axis = new Vector3(...pose.axis)
  const edge = step.connection!.edge
  const other = edge.panels.find(p => p!==step.panel)!
  const normal = new Vector3(...step.panel!.normal).applyAxisAngle(axis,pose.angle)
  expect(normal.distanceTo(new Vector3(...other.normal))).toBeCloseTo(0)
  const delta = new Vector3(...edge.end.position).sub(new Vector3(...pose.pivot))
  expect(delta.clone().applyAxisAngle(axis,pose.angle).distanceTo(delta)).toBeCloseTo(0)
  expect(Math.abs(motion(step,1).angle!)).toBe(0)
})
