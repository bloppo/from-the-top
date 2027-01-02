import { stockParts } from './fabricationInventory'
import { nest } from './sheetNesting'
import type { Sculpture, ExportSettings, NestingSettings, TabSession } from './types'

type Request = {model:Sculpture,tabs:TabSession,output:ExportSettings,sheet:NestingSettings}
self.onmessage = ({data:{model,tabs,output,sheet}}:MessageEvent<Request>) => {
  try {
    const parts = stockParts(model,tabs,output,sheet)
    const layout = nest(parts,sheet,progress => self.postMessage({progress}))
    self.postMessage({layout})
  } catch (e) {
    self.postMessage({error:e instanceof Error ? e.message : 'Cannot prepare sheets.'})
  }
}
