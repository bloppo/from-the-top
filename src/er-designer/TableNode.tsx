import { useEffect } from 'react'
import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Actions, Model, Table } from './types'

export type Card = Node<{ table: Table, model: Model, actions: Actions, focused: boolean }, 'table'>

export default function TableNode({ data }: NodeProps<Card>) {
  const { table, model, actions } = data
  const updateHandles = useUpdateNodeInternals()
  useEffect(() => { updateHandles(table.id) }, [table.id, table.columns, updateHandles])
  function remove(id?: string) {
    if (!window.confirm(id ? 'Delete this column?' : 'Delete this table and its columns?')) return
    const tables = id ? model.tables.map(t => t === table ? { ...t, columns: t.columns.filter(c => c.id !== id) } : t)
      : model.tables.filter(t => t !== table)
    actions.save({ ...model, tables })
  }
  return <div className={'rounded-xl bg-white text-sm shadow-md ' + (data.focused ? 'ring-4 ring-blue-500' : 'ring-1 ring-slate-200')}>
    <div className="flex h-11 items-center gap-2 rounded-t-xl bg-slate-900 px-4 text-white">
      <strong className="flex-1 truncate" title={table.name}>{table.name}</strong>
      {actions.update && <button className="nodrag" aria-label={'Rename ' + table.name} onClick={() => actions.edit({ kind: 'table', table })}><Pencil size={15}/></button>}
      {actions.remove && <button className="nodrag" aria-label={'Delete ' + table.name} onClick={() => remove()}><Trash2 size={15}/></button>}
    </div>
    {table.columns.map(column => {
      const links = model.relationships.filter(link => link.target === column.id && link.cardinality !== 'M:N')
      const unique = column.unique || links.some(link => link.cardinality === '1:1')
      const flags = [column.primary && 'PK', links.length > 0 && 'FK', unique && 'UQ'].filter(Boolean).join(' ')
      return <div key={column.id} className="relative flex h-10 items-center gap-2 border-b border-slate-100 px-4">
        <Handle type="target" id={column.id} position={Position.Left} style={{ width: 10, height: 10, background: '#0284c7' }}/>
        <button disabled={!actions.update} className="nodrag min-w-0 flex-1 text-left enabled:hover:text-blue-700"
          onClick={() => actions.edit({ kind: 'column', table, column })}>
          <span className="block truncate" title={column.name}>{column.name}</span>
          <span className="block truncate text-[10px] leading-3 text-slate-500" title={column.defaultValue}>
            {column.nullable ? 'NULL' : 'NOT NULL'}{column.defaultValue && ' · ' + column.defaultValue}
          </span>
        </button>
        <span className="text-xs font-bold text-blue-700">{flags}</span>
        <code className="max-w-24 truncate text-xs text-slate-600" title={column.dataType}>{column.dataType}</code>
        {actions.remove && <button className="nodrag text-slate-500" aria-label={'Delete ' + column.name} onClick={() => remove(column.id)}><Trash2 size={13}/></button>}
        {(column.primary || column.unique) && <Handle id={column.id} type="source" position={Position.Right} style={{ width: 11, height: 11, background: '#2563eb' }}/>}
      </div>
    })}
    <div className="flex h-9 items-center px-4 text-xs text-blue-800">
      {actions.create ? <button className="nodrag" onClick={() => actions.edit({ kind: 'column', table })}>+ Add column</button> : table.columns.length + ' columns'}
    </div>
  </div>
}
