import { useState } from 'react'
import { input, type Column } from './types'

export default function ColumnDialog({ column }: { column?: Column }) {
  const [primary, setPrimary] = useState(column?.primary ?? false)
  return <>
    <label>Data type<input className={input} name="dataType" required maxLength={40} list="er-types" defaultValue={column?.dataType ?? 'TEXT'} /></label>
    <datalist id="er-types">{['UUID','TEXT','INTEGER','BOOLEAN','DATE','TIMESTAMP','DECIMAL','VARCHAR(255)'].map(type => <option key={type}>{type}</option>)}</datalist>
    <div className="flex gap-5">
      <label><input type="checkbox" name="primary" checked={primary} onChange={e => setPrimary(e.target.checked)} /> Primary key</label>
      <label><input type="checkbox" name="unique" defaultChecked={column?.unique} /> Unique</label>
      <label><input key={String(primary)} type="checkbox" name="nullable" disabled={primary} defaultChecked={!primary && column?.nullable} /> Nullable</label>
    </div>
    <label>Default value<input className={input} name="defaultValue" maxLength={200} defaultValue={column?.defaultValue} /></label>
    <label>Business definition<textarea className={input} name="businessDefinition" rows={2} maxLength={1000} defaultValue={column?.businessDefinition}/></label>
  </>
}
