import type { GeneratedFile } from './types.ts'

export function formFile(): GeneratedFile {
  return { path: 'frontend/src/forms/RecordForm.tsx', content: /* language=TEXT */ `import { useState } from 'react'
import { label, resources, type Resource, type Field } from '../model'
import type { Payload } from '../services/api'

function initial(field: Field, existing: unknown) {
  if (existing !== undefined) return existing
  if (field.fallback !== undefined) return field.type === 'Boolean' ? field.fallback === 'true' : field.fallback
  if (field.identifier && field.type === 'UUID') return crypto.randomUUID()
  if (field.required && field.type === 'Boolean') return false
  return undefined
}

function dateTime(value: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 23)
}

function Control({ field, existing, editing, path, prefix }: {
  prefix: string; field: Field; existing: unknown; editing: boolean; path: string[]
}) {
  const [value, set] = useState(() => initial(field, existing))
  const title = label(field.name)
  const key = prefix + field.name
  const locked = editing && field.identifier
  const numeric = field.type === 'Integer' || field.type === 'Decimal'
  if (field.type === 'Custom') {
    const target = resources.find(r => r.name === field.target)
    if (!target) return <p role="alert">Missing type for {title}</p>
    return <fieldset disabled={locked}>
      <legend>{title} · {label(target.name)}</legend>
      {!field.required && <label><input type="checkbox" name={key + '-include'} checked={value !== undefined}
        onChange={e => set(e.target.checked ? {} : undefined)} /> Include {title}</label>}
      {(field.required || value !== undefined) && (path.includes(target.name) && value === undefined ?
        <p role="alert">This required type is recursive. Review the model.</p> :
        <Fields resource={target} data={(value ?? {}) as Payload} editing={editing} path={path} prefix={key + '.'} />)}
    </fieldset>
  }
  if (field.type === 'Boolean') return <label>
    <input type="checkbox" disabled={locked} checked={value === true} onChange={e => set(e.target.checked)} /> {title}
    {value !== undefined && <input type="hidden" name={key} value={String(value)} />}
  </label>
  if (field.type === 'Enum') return <label>{title}
    <select name={key} required={field.required} disabled={locked} defaultValue={String(value ?? '')}>
      <option value="">Select…</option>
      {field.values?.map(option => <option key={option}>{option}</option>)}
    </select>
  </label>
  const type = numeric ? 'number' : field.type === 'Date' ? 'date' : field.type === 'DateTime' ? 'datetime-local' : 'text'
  return <label>{title}
    <input name={key} type={type} required={field.required} readOnly={locked}
      step={field.type === 'Integer' ? 1 : numeric || type === 'datetime-local' ? 'any' : undefined}
      pattern={field.type === 'UUID' ? '[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}' : undefined}
      defaultValue={type === 'datetime-local' ? dateTime(String(value ?? '')) : String(value ?? '')} />
  </label>
}

function Fields({ resource, data, editing, path, prefix = '' }: {
  prefix?: string; resource: Resource; data: Payload; editing: boolean; path: string[]
}) {
  const chain = [...path, resource.name]
  return <div className="fields grid gap-4">
    {resource.fields.map(field => <Control key={field.name} field={field} prefix={prefix}
      existing={data[field.name]} editing={editing} path={chain} />)}
  </div>
}

export function payload(resource: Resource, form: FormData, original?: Payload, prefix = '', depth = 0): Payload {
  if (depth > 32) throw new Error('Nested fields exceed the supported depth.')
  const body: Payload = {}
  for (const f of resource.fields) {
    const key = prefix + f.name
    if (original && f.identifier) {
      body[f.name] = original[f.name]
      continue
    }
    if (f.type === 'Custom') {
      if (!f.required && !form.has(key + '-include')) continue
      const target = resources.find(r => r.name === f.target)
      if (!target) throw new Error('Missing model type.')
      body[f.name] = payload(target, form, original?.[f.name] as Payload | undefined, key + '.', depth + 1)
      continue
    }
    const raw = form.get(key)
    if (typeof raw !== 'string' || !raw) {
      if (f.required) throw new Error(label(f.name) + ' is required.')
      continue
    }
    if (f.type === 'Integer' && !Number.isSafeInteger(Number(raw))) throw new Error('Enter a safe integer for ' + label(f.name))
    body[f.name] = f.type === 'Integer' || f.type === 'Decimal' ? Number(raw)
      : f.type === 'Boolean' ? raw === 'true' : f.type === 'DateTime' ? new Date(raw).toISOString() : raw
  }
  return body
}

export default function RecordForm({ resource, original, submit, busy, cancel, action }: {
  resource: Resource; original?: Payload; submit: (body: Payload) => void; busy: boolean; cancel?: () => void; action: string
}) {
  const [error, setError] = useState('')
  return <form onSubmit={e => {
    e.preventDefault()
    if (busy) return
    setError('')
    try { submit(payload(resource, new FormData(e.currentTarget), original)) }
    catch (err) { setError((err as Error).message) }
  }}>
    <Fields resource={resource} data={original ?? {}} editing={!!original} path={[]} />
    {error && <p role="alert">{error}</p>}
    <div className="actions flex gap-3 justify-end">
      {cancel && <button type="button" disabled={busy} onClick={cancel}>Cancel</button>}
      <button type="submit" className="primary" disabled={busy}>{busy ? 'Submitting…' : action}</button>
    </div>
  </form>
}
` }
}
