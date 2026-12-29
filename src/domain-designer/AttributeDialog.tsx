import { useState } from 'react'
import { dataTypes, lineage } from './types'
import type { Model } from './types'

type Props = { model?: Model; owner: Model; models: Model[]; input: string }

export default function AttributeDialog({ model, owner, models, input }: Props) {
  const [type, setType] = useState<string>(model?.dataType ?? 'String')
  const [identifier, setIdentifier] = useState(!!model?.identifier)
  const context = lineage(models, owner).find(m => m.kind === 'context')
  const choices = models.filter(m => (m.kind === 'entity' || m.kind === 'valueObject') &&
    context && lineage(models, m).includes(context))
  return <fieldset className="grid min-w-0 gap-3">
    {['behavior', 'command', 'event'].includes(owner.kind) && <label>Direction
      <select className={input} name="direction" defaultValue={model?.direction ?? (owner.kind === 'event' ? 'Output' : 'Input')}>
        <option>Input</option><option>Output</option>
      </select>
    </label>}
    <label>Data type
      <select name="dataType" className={input} value={type} onChange={e => setType(e.target.value)}>
        {dataTypes.map(t => <option key={t}>{t}</option>)}
      </select>
    </label>
    {type === 'Custom' ? <label>Model type
      <select name="typeId" className={input} required defaultValue={model?.typeId ?? ''}>
        <option value="">Choose a type</option>
        {choices.map(m => <option key={m.id} value={m.id}>
          {m.kind === 'entity' ? models.find(a => a.id === m.parentId)?.name + ' / ' : ''}{m.name}
        </option>)}
      </select>
    </label> : <>
      {type === 'Enum' && <label>Enum values
        <input name="enumValues" required maxLength={2000} className={input} placeholder="red, black"
          defaultValue={model?.enumValues?.join(', ')} />
      </label>}
      <label>Default value
        <input name="defaultValue" maxLength={500} className={input} defaultValue={model?.defaultValue ?? ''}
          placeholder={type === 'Boolean' ? 'true or false' : type === 'DateTime' ? 'YYYY-MM-DDTHH:mm' : type === 'Date' ? 'YYYY-MM-DD' : 'Optional'} />
      </label>
    </>}
    <div className="flex flex-wrap gap-4">
      {owner.kind === 'entity' && <label><input type="checkbox" name="identifier" checked={identifier}
        onChange={e => setIdentifier(e.target.checked)} /> Identifier</label>}
      {identifier ? <span>Required and unique</span> : <>
        <label><input type="checkbox" name="required" defaultChecked={!!model?.required} /> Required</label>
        <label><input type="checkbox" name="unique" defaultChecked={!!model?.unique} /> Unique</label>
      </>}
    </div>
  </fieldset>
}
