import { input, type Link, type Model } from './types'

export default function RelationshipDialog({ model, link }: { model: Model, link: Link }) {
  return <>
    {(['source','target'] as const).map(side => <label key={side}>
      {side === 'source' ? 'Source key' : 'Target column'}
      <select required name={side} className={input} defaultValue={link[side]}>
        <option value="">Choose a column</option>
        {model.tables.map(table => <optgroup key={table.id} label={table.name}>
          {table.columns.filter(c => side === 'target' || c.primary || c.unique).map(c =>
            <option value={c.id} key={c.id}>{table.name}.{c.name} ({c.dataType})</option>)}
        </optgroup>)}
      </select>
    </label>)}
    <label>Cardinality<select className={input} name="cardinality" defaultValue={link.cardinality}>
      <option value="1:N">One to many</option><option value="1:1">One to one</option><option value="M:N">Many to many</option>
    </select></label>
    <p>One-to-many and one-to-one mark the target as a foreign key. One-to-one also implies uniqueness. Many-to-many links two keys conceptually.</p>
  </>
}
