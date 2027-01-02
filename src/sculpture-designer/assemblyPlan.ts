import { prerequisites } from './assemblyDependencies'
import { fabricate } from './fabricationPatterns'
import { developPanel } from './panelDevelopment'
import { describeStep } from './assemblyInstructions'
import { planWarnings } from './assemblyPlanValidation'
import { sequenceParts } from './assemblySequence'
import { defaultTabs } from './tabAssignment'
import type { AssemblyGraph, AssemblyPlan, TabSession, RibSet, GussetSet } from './types'

export function assemblyPlan(graph:AssemblyGraph,start:string,tabs:TabSession=defaultTabs,frame?:RibSet,supports?:GussetSet):AssemblyPlan {
  const ribs = frame?.items ?? [], gussets = supports?.items ?? []
  const operations = sequenceParts(graph,start,tabs,ribs,gussets)
  if (tabs.settings.enabled) {
    const invalid = new Map<string,string>()
    for (const {panels} of graph.groups) for (const panel of panels) {
      const pattern = fabricate(developPanel(panel),graph,tabs)
      for (const tab of pattern.fabrication?.tabs ?? []) {
        if (tab && (tab.error || !tab.geometry)) invalid.set(tab.edgeId,tab.error || 'Missing tab geometry.')
      }
    }
    for (const op of operations) {
      if (!op.owner || !op.connection) continue
      const issue = invalid.get(op.connection.edge.id)
      if (issue) op.warning = 'Check the tab on '+op.owner+' before assembly. '+issue
    }
  }
  const dependencies = prerequisites(operations)
  const steps = operations.map((op,i) => ({...op,...describeStep(op),requires:dependencies[i]}))
  const warnings = planWarnings(graph,steps,[...ribs,...gussets].map(p => p.id))
  if (frame?.error) warnings.unshift(frame.error)
  if (supports?.error) warnings.unshift(supports.error)
  if (supports?.concave.length) warnings.push('Unsupported gusset joints · '+supports.concave.join(', '))
  return {steps,warnings}
}
