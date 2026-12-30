import { useState } from 'react'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../components/ui/dialog'
import { button } from './types'

type Props = { name: string, sql: string, close: () => void, migration?: boolean }

export default function SQLPreview({ name, sql, close, migration }: Props) {
  const [notice, setNotice] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(sql)
      setNotice('SQL copied.')
    } catch {
      setNotice('Clipboard unavailable. Select and copy the preview manually.')
    }
  }
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([sql], { type: 'application/sql;charset=utf-8' }))
    link.download = (name.replace(/[^a-z0-9_-]+/gi, '_') || 'model') + '.sql'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="sm:max-w-3xl">
      <DialogTitle>{migration ? 'PostgreSQL migration' : 'PostgreSQL preview'}</DialogTitle>
      <DialogDescription>{name} · {migration ? 'Check dependencies and test against a backup before use.' : 'Review before running in an empty schema.'} Export only.</DialogDescription>
      <textarea aria-label="PostgreSQL" readOnly spellCheck={false} value={sql} wrap="off"
        className="h-[50vh] w-full resize-none rounded-lg bg-slate-900 p-4 font-mono text-sm text-sky-100"/>
      <div className="flex flex-wrap items-center gap-2">
        <button className={button} onClick={copy}>Copy SQL</button>
        <button className={button} onClick={download}>Download .sql</button>
        <span role="status" className="text-sm">{notice}</span>
      </div>
    </DialogContent>
  </Dialog>
}
