import type { Gusset, GussetPattern } from './types'

export function groupGussets(items:Gusset[]) {
  const groups = new Map<string,GussetPattern>()
  for (const item of items) {
    if (item.error || item.warning) continue
    const g = item.geometry
    const key = [g.width,g.height,g.relief,item.thickness].map(n => n.toFixed(6)).join('/')
    let pattern = groups.get(key)
    if (!pattern) {
      pattern = {code:'GS'+String(groups.size+1).padStart(2,'0'),items:[]}
      groups.set(key,pattern)
    }
    pattern.items.push(item)
  }
  return [...groups.values()]
}
