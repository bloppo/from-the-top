import { strToU8, zipSync } from 'fflate'
import type { Model } from './types'

export function modelJSON({ name, description, tables, relationships }: Model) {
  return JSON.stringify({ format: 'er-model', version: 1, name, description, tables, relationships })
}

function filename(model: Model) {
  return 'er-' + model.name.replace(/[^a-z0-9_-]+/gi, '_') + '.json'
}

export function modelArchive(models: Model[]) {
  return zipSync(Object.fromEntries(models.map((model, i) =>
    [String(i + 1) + '-' + filename(model), strToU8(modelJSON(model))])))
}

export function exportModels(selection: Model | Model[]) {
  const link = document.createElement('a')
  const all = Array.isArray(selection)
  link.download = all ? 'er-models.zip' : filename(selection)
  const blob = all ? new Blob([new Uint8Array(modelArchive(selection))], { type: 'application/zip' }) :
    new Blob([modelJSON(selection)], { type: 'application/json' })
  link.href = URL.createObjectURL(blob)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
