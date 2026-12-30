import { useRef } from 'react'
import { button, type Actions, type Model } from './types'
import { dictionary, documentation } from './documentationGenerator'
import { download } from './dictionaryExport'

export default function Documentation({ model, actions }: { model: Model, actions: Actions }) {
  const preview = useRef<HTMLIFrameElement>(null)
  const html = documentation(model, 'html')
  return <section className="grid gap-3 p-4">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="mr-auto text-lg font-semibold">Database documentation</h2>
      <button className={button} onClick={() => download(model.name, 'md', documentation(model, 'md'))}>Markdown</button>
      <button className={button} onClick={() => download(model.name, 'html', html)}>HTML</button>
      <button className={button} onClick={() => preview.current?.contentWindow?.print()}>Print / Save PDF</button>
    </div>
    {actions.update && <details className="rounded-md bg-blue-50 p-3 text-sm text-blue-950">
      <summary className="cursor-pointer font-medium">Edit descriptions</summary>
      <div className="mt-2 flex flex-wrap gap-2">
        <button className={button} onClick={() => actions.edit({ kind: 'model', rename: true })}>Model overview</button>
        {model.tables.map(table => <button key={table.id} className={button} onClick={() => actions.edit({ kind: 'table', table })}>{table.name}</button>)}
        {dictionary(model).links.map(({ link, text }) => <button key={link.id} className={button} onClick={() => actions.edit({ kind: 'link', link })}>{text}</button>)}
      </div>
      <p className="mt-2">Edit column definitions in Dictionary.</p>
    </details>}
    <iframe ref={preview} title="Documentation preview" sandbox="allow-same-origin allow-modals" srcDoc={html}
      className="h-[60vh] w-full rounded-lg border bg-white"/>
  </section>
}
