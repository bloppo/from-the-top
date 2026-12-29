import { strToU8, zipSync } from 'fflate'
import type { GeneratedFile } from './types'

export function archive(files: GeneratedFile[]) {
  const entries = Object.fromEntries(files.map(file => [file.path, strToU8(file.content)]))
  return zipSync(entries)
}

export function download(name: string, content: string | Uint8Array) {
  const blob = typeof content === 'string' ? new Blob([content], { type: 'text/plain;charset=utf-8' }) :
    new Blob([new Uint8Array(content)], { type: 'application/zip' })
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(blob)
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000)
}
