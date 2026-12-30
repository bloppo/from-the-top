import { strToU8, zipSync } from 'fflate'
import type { Project } from './projectGenerator'

export function projectArchive({ files, errors }: Project) {
  if (errors.length || !files['package.json']) throw new Error('Resolve generation errors before export.')
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, content]) =>
    ['generated-project/' + path, strToU8(content)])))
}

export function downloadProject(project: Project) {
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(new Blob([new Uint8Array(projectArchive(project))], { type: 'application/zip' }))
  anchor.download = 'generated-project.zip'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000)
}
