const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const dotenv = require('dotenv')
const neo4j = require('neo4j-driver')

dotenv.config({
  path: path.join(__dirname, '.env'),
  quiet: true,
})

const migrationsDirectory = path.join(__dirname, '..', 'neo4j', 'migrations')
const migrationFilePattern = /^V(\d+)__(.+)\.cypher$/
const migrationVariablePattern = /\{\{([A-Z0-9_]+)\}\}/g

function createDriver() {
  if (!process.env.NEO4J_PASSWORD) {
    throw new Error('Set NEO4J_PASSWORD in backend/.env before running migrations.')
  }

  return neo4j.driver(
    process.env.NEO4J_URI || 'bolt://localhost:7687',
    neo4j.auth.basic(
      process.env.NEO4J_USERNAME || 'neo4j',
      process.env.NEO4J_PASSWORD,
    ),
    { disableLosslessIntegers: true },
  )
}

async function readMigrations() {
  const filenames = await fs.readdir(migrationsDirectory)

  return Promise.all(
    filenames
      .map((filename) => {
        const match = filename.match(migrationFilePattern)
        if (!match) {
          return null
        }

        return {
          filename,
          version: Number(match[1]),
          description: match[2].replaceAll('_', ' '),
        }
      })
      .filter(Boolean)
      .sort((left, right) => left.version - right.version)
      .map(async (migration) => ({
        ...migration,
        statements: (await fs.readFile(
          path.join(migrationsDirectory, migration.filename),
          'utf8',
        ))
          .split(/;\s*(?:\r?\n|$)/)
          .map((statement) => statement.trim())
          .filter(Boolean),
      })),
  )
}

function getMigrationVariables(statement) {
  const variables = [...statement.matchAll(migrationVariablePattern)].map(
    (match) => match[1],
  )
  if (variables.length === 0) {
    return statement
  }

  const username = process.env.MIGRATION_USERNAME
  const password = process.env.MIGRATION_PASSWORD
  const role = process.env.MIGRATION_ROLE
  if (!username || !password || !role) {
    throw new Error(
      'MIGRATION_USERNAME, MIGRATION_PASSWORD, and MIGRATION_ROLE are required for parameterized migrations.',
    )
  }

  const salt = crypto.randomBytes(16)
  const passwordHash = crypto.scryptSync(password, salt, 64)
  const values = {
    PROVISIONED_USERNAME: username,
    PROVISIONED_ROLE: role,
    PROVISIONED_PASSWORD_SALT: salt.toString('hex'),
    PROVISIONED_PASSWORD_HASH: passwordHash.toString('hex'),
  }

  return statement.replace(migrationVariablePattern, (_, variable) => {
    const value = values[variable]
    if (!value) {
      throw new Error(`Unsupported migration variable: ${variable}`)
    }

    return value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")
  })
}

async function migrate() {
  const driver = createDriver()
  const session = driver.session()

  try {
    await driver.verifyConnectivity()
    const migrations = await readMigrations()
    const appliedResult = await session.run(
      'MATCH (migration:SchemaMigration) RETURN migration.version AS version',
    )
    const appliedVersions = new Set(
      appliedResult.records.map((record) => Number(record.get('version'))),
    )

    for (const migration of migrations) {
      if (appliedVersions.has(migration.version)) {
        console.log(`Skipping V${String(migration.version).padStart(3, '0')}`)
        continue
      }

      for (const statement of migration.statements.map(getMigrationVariables)) {
        await session.run(statement)
      }

      await session.run(
        `CREATE (migration:SchemaMigration {
          version: $version,
          description: $description,
          appliedAt: datetime()
        })`,
        {
          version: migration.version,
          description: migration.description,
        },
      )

      console.log(`Applied ${migration.filename}`)
    }
  } finally {
    await session.close()
    await driver.close()
  }
}

if (require.main === module) {
  migrate().catch((error) => {
    console.error('Neo4j migration failed:', error)
    process.exitCode = 1
  })
}

module.exports = {
  getMigrationVariables,
  migrate,
  readMigrations,
}
