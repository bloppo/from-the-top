import type { AssemblyGraph, AssemblyReport } from './types'

export function validateAssembly(graph:AssemblyGraph): AssemblyReport {
  let boundaryCount = 0, missingCount = 0, connectionCount = 0
  for (const connection of graph.connections) {
    if (connection.kind === 'Boundary') boundaryCount++
    else if (!connection.instruction) missingCount++
    else connectionCount++
  }
  return {boundaryCount,missingCount,connectionCount,groupCount:graph.groups.length}
}
