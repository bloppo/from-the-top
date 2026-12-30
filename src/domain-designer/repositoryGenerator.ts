import type { GeneratedFile, Resource } from './types'

const database = /* language=TEXT */ `import neo4j from 'neo4j-driver'

export interface Database {
  run(write: boolean, query: string, params: Record<string, unknown>): Promise<unknown[]>
}

export function connect() {
  const { NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD, NEO4J_DATABASE } = process.env
  if (!NEO4J_URI || !NEO4J_USER || !NEO4J_PASSWORD || !NEO4J_DATABASE) {
    throw new Error('Configure Neo4j environment variables before connecting')
  }
  const driver = neo4j.driver(NEO4J_URI, neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD))
  const session = () => driver.session({ database: NEO4J_DATABASE })
  const db: Database = {
    async run(write, query, params) {
      const s = session()
      try {
        const result = write ? await s.executeWrite(tx => tx.run(query, params))
          : await s.executeRead(tx => tx.run(query, params))
        return result.records.map(row => row.get(0))
      } finally { await s.close() }
    },
  }
  return { db, session, close: () => driver.close() }
}
`

const contract = /* language=TEXT */ `export type Payload = Record<string, unknown>
export type Snapshot = { id: string; data: Payload }
export interface Repository {
  list(): Promise<Snapshot[]>
  find(id: string): Promise<Snapshot | undefined>
  create(data: Payload): Promise<Snapshot>
  replace(id: string, data: Payload): Promise<Snapshot | undefined>
  remove(id: string): Promise<boolean>
}
`

function implementation(root: Resource) {
  const label = root.label
  const indexed = root.fields.filter(f => f.unique || f.identifier)
  const keys = indexed.map(f => '      key_' + f.name + ': JSON.stringify(data.' + f.name + ') ?? null,')
  const guard = indexed.filter(f => f.identifier).map(f => 'n.key_' + f.name + ' = $props.key_' + f.name).join(' AND ')
  const projection = 'RETURN {id: n.id, payload: n.payload}'
  return /* language=TEXT */ `import { randomUUID } from 'node:crypto'
import type { Database } from '../database/connection.js'
import type { Repository, Payload, Snapshot } from './Repository.js'

export class ${root.name}Repository implements Repository {
  constructor(private readonly db: Database) {}

  private properties(data: Payload) {
    return {
      payload: JSON.stringify(data),
${keys.join('\n')}
    }
  }

  private async rows(write: boolean, query: string, params: Record<string, unknown>): Promise<Snapshot[]> {
    const rows = await this.db.run(write, query, params)
    return rows.map(row => {
      const { id, payload } = row as { id: string; payload: string }
      return { id, data: JSON.parse(payload) }
    })
  }

  list() {
    return this.rows(false, 'MATCH (n:${label}) WITH n ORDER BY n.id LIMIT 100 ${projection}', {})
  }

  async find(id: string) {
    return (await this.rows(false, 'MATCH (n:${label} {id: $id}) ${projection}', { id }))[0]
  }

  async create(data: Payload) {
    const [created] = await this.rows(true, 'CREATE (n:${label} {id: $id}) SET n += $props ${projection}',
      { id: randomUUID(), props: this.properties(data) })
    return created
  }

  async replace(id: string, data: Payload) {
    const [updated] = await this.rows(true, 'MATCH (n:${label} {id: $id}) ${guard ? 'WHERE ' + guard + ' ' : ''}SET n += $props ${projection}',
      { id, props: this.properties(data) })
    return updated
  }

  async remove(id: string) {
    const rows = await this.db.run(true, 'MATCH (n:${label} {id: $id}) DELETE n RETURN true', { id })
    return rows.length > 0
  }
}
`
}

export function repositories(roots: Resource[]): GeneratedFile[] {
  return [
    { path: 'infrastructure/database/connection.ts', content: database },
    { path: 'infrastructure/repositories/Repository.ts', content: contract },
    ...roots.map(root => ({
      path: 'infrastructure/repositories/' + root.name + 'Repository.ts', content: implementation(root),
    })),
  ]
}
