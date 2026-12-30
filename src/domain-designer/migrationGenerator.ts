import type { GeneratedFile, Resource } from './types'

const runner = `import { readdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { connect } from './infrastructure/database/connection.js'

const folder = 'neo4j/migrations'
const files = (await readdir(folder)).filter(f => /^V[0-9]{3}__.+[.]cypher$/.test(f)).sort()
const connection = connect()
const session = connection.session()
try {
  for (const file of files) {
    const source = await readFile(folder + '/' + file, 'utf8')
    const version = file.slice(0, 4)
    const checksum = createHash('sha256').update(source.replaceAll('\\r\\n', '\\n')).digest('hex')
    const previous = await session.run('MATCH (m:GeneratedMigration {version: $version}) RETURN m.checksum', { version })
    if (previous.records.length) {
      if (previous.records[0].get(0) !== checksum) throw new Error('Changed migration ' + version)
      continue
    }
    // Schema operations use separate auto-commit transactions. Keep each statement idempotent.
    for (const statement of source.split(';').map(s => s.trim()).filter(Boolean)) await session.run(statement)
    await session.run('CREATE (:GeneratedMigration {version: $version, checksum: $checksum, applied: datetime()})',
      { version, checksum })
    console.log('Applied', file)
  }
} finally {
  await session.close()
  await connection.close()
}
`

export function migrations(roots: Resource[]): GeneratedFile[] {
  const statements = ['CREATE CONSTRAINT generated_migration IF NOT EXISTS FOR (m:GeneratedMigration) REQUIRE m.version IS UNIQUE;']
  for (const root of roots) {
    const keys = ['id', ...root.fields.filter(f => f.unique || f.identifier).map(f => 'key_' + f.name)]
    for (const key of keys) {
      statements.push('CREATE CONSTRAINT ' + root.label + '_' + key + ' IF NOT EXISTS FOR (n:' + root.label + ') REQUIRE n.' + key + ' IS UNIQUE;')
    }
  }
  return [
    { path: 'neo4j/migrations/V001__Create_schema.cypher', content: statements.join('\n') + '\n' },
    { path: 'migrate.ts', content: runner },
  ]
}
