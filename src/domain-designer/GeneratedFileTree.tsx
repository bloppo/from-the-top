import { FileCode, FolderOpen } from 'lucide-react'
import type { GeneratedFile } from './types'

type Props = { files: GeneratedFile[]; current: string; select: (path: string) => void }

export default function GeneratedFileTree({ files, current, select }: Props) {
  const folders = new Map<string, GeneratedFile[]>()
  for (const file of files) {
    const folder = file.path.split('/').slice(0, -1).join('/')
    if (!folders.has(folder)) folders.set(folder, [])
    folders.get(folder)!.push(file)
  }
  return <nav aria-label="Generated files" className="min-w-0 space-y-3 bg-slate-50 p-3 text-sm">
    <h3 className="px-2 font-semibold">Generated files ({files.length})</h3>
    {[...folders].map(([folder, items]) => {
      const list = items.map(file => <button key={file.path} aria-current={file.path === current ? 'true' : undefined}
        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left wrap-anywhere hover:bg-blue-50 aria-current:bg-blue-100 aria-current:text-blue-900"
        onClick={() => select(file.path)}><FileCode size={15} className="shrink-0" />{file.path.split('/').pop()}</button>)
      return folder ? <details key={folder} open>
        <summary className="cursor-pointer py-1 font-medium text-slate-700">
          <FolderOpen size={16} className="mr-1 inline" />{folder}
        </summary>{list}
      </details> : <div key="root">{list}</div>
    })}
  </nav>
}
