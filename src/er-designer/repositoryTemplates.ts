// These structural types accept a node-postgres pool or an acquired client.
export const databaseTemplate = `export interface Queryable {
  query(sql: string, values?: unknown[]): Promise<{ rows: unknown[] }>
}

export interface PoolLike {
  connect(): Promise<Queryable & { release(discard?: boolean): void }>
}

export async function withTransaction<T>(pool: PoolLike, work: (client: Queryable) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  let discard = false
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch {
      discard = true
    }
    throw error
  } finally {
    client.release(discard)
  }
}

function page(limit: number, offset: number) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000 ||
      !Number.isSafeInteger(offset) || offset < 0) {
    throw new RangeError('Expected a limit of 1–1000 and a nonnegative offset.')
  }
  return [limit, offset]
}`

export const valuesTemplate = `function bind(name: string, value: unknown) {
  return jsonFields.has(name) && value !== null ? JSON.stringify(value) : value
}

function fields(input: object, updating: boolean) {
  const data = input as Record<string, unknown>
  const names: string[] = []
  const values: unknown[] = []
  for (const name of Object.keys(data)) {
    const sqlName = columns.get(name)
    if (!sqlName || (updating && keys.has(name))) throw new Error('Invalid write column: ' + name)
    if (data[name] === undefined) continue
    names.push(sqlName)
    values.push(bind(name, data[name]))
  }
  return { names, values }
}`

export const readTemplate = [
  `  async findAll(limit = 50, offset = 0, options: {
    filter?: { column: string, value: unknown }
    sort?: string
    direction?: 'asc' | 'desc'
  } = {}): Promise<Row[]> {
    const values: unknown[] = page(limit, offset)
    let where = ''
    let ordering = order
    if (options.filter) {
      const { column, value } = options.filter
      const field = columns.get(column)
      if (!field || value === undefined) throw new Error('Invalid filter.')
      where = ' WHERE ' + field + ' IS NOT DISTINCT FROM $3'
      values.push(bind(column, value))
    }
    if (options.sort !== undefined) {
      const field = columns.get(options.sort)
      if (!field) throw new Error('Invalid sort field.')
      const direction = options.direction === 'desc' ? ' DESC' : ' ASC'
      const tieBreakers = keyNames.filter(name => name !== options.sort).map(name => columns.get(name)!)
      ordering = ' ORDER BY ' + [field + direction, ...tieBreakers].join(', ')
    }
    const result = await this.db.query(select + where + ordering + ' LIMIT $1 OFFSET $2', values)
    return result.rows as Row[]
  }`,
  `  async count(): Promise<number> {
    const result = await this.db.query('SELECT COUNT(*) AS total FROM ' + table)
    const total = Number((result.rows[0] as { total: string }).total)
    if (!Number.isSafeInteger(total)) throw new RangeError('Count exceeds safe integer range.')
    return total
  }`,
  `  async create(input: Create): Promise<Row> {
    const { names, values } = fields(input, false)
    const slots = names.map((_, i) => '$' + (i + 1))
    const body = names.length
      ? '(' + names.join(', ') + ') VALUES (' + slots.join(', ') + ')'
      : 'DEFAULT VALUES'
    const result = await this.db.query('INSERT INTO ' + table + ' ' + body + ' RETURNING ' + projection, values)
    if (!result.rows.length) throw new Error('Insert returned no row.')
    return result.rows[0] as Row
  }`,
].join('\n\n')

export const keyTemplate = `  async findById(id: Key): Promise<Row | null> {
    const result = await this.db.query(select + whereKey, keyValues(id))
    return (result.rows[0] as Row | undefined) ?? null
  }

  async exists(id: Key): Promise<boolean> {
    const result = await this.db.query('SELECT 1 FROM ' + table + whereKey + ' LIMIT 1', keyValues(id))
    return result.rows.length > 0
  }

  async delete(id: Key): Promise<boolean> {
    const result = await this.db.query('DELETE FROM ' + table + whereKey + ' RETURNING 1', keyValues(id))
    return result.rows.length > 0
  }`

export const updateTemplate = `  async update(id: Key, input: Update): Promise<Row | null> {
    const key = keyValues(id)
    const { names, values } = fields(input, true)
    if (!names.length) throw new Error('At least one change is required.')
    const assignments = names.map((name, i) => name + ' = $' + (key.length + i + 1))
    const sql = 'UPDATE ' + table + ' SET ' + assignments.join(', ') + whereKey + ' RETURNING ' + projection
    const result = await this.db.query(sql, [...key, ...values])
    return (result.rows[0] as Row | undefined) ?? null
  }`
