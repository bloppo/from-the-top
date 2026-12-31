import { strToU8, zipSync } from 'fflate'
import type { Project } from './projectGenerator'

type Root = 'generated-project' | 'generated-application'

export function projectArchive({ files, errors }: Project, root: Root = 'generated-project') {
  if (errors.length || !files['package.json']) throw new Error('Resolve generation errors before export.')
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, content]) =>
    [root + '/' + path, strToU8(content)])))
}

export function downloadProject(project: Project, root: Root = 'generated-project') {
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(new Blob([new Uint8Array(projectArchive(project, root))], { type: 'application/zip' }))
  anchor.download = root + '.zip'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000)
}
