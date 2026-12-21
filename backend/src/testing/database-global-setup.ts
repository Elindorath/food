import { fileURLToPath, URL } from 'node:url'

import { PostgreSqlContainer } from '@testcontainers/postgresql'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'

import type { TestProject } from 'vitest/node'

// Same image and initialization as `docker-compose.yml`.
const IMAGE = 'postgres:19.0-alpine3.24'
const DATABASE = 'food_test'
const ROLES_SCRIPT = fileURLToPath(new URL('../../../docker/postgres/initdb/01-roles.sh', import.meta.url))
const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../.drizzle', import.meta.url))
// Roles created by `01-roles.sh`, with passwords of the test container only.
const MIGRATOR = { password: 'migrator', username: 'app_migrator' }
const RUNTIME = { password: 'runtime', username: 'app_runtime' }

// Starts a PostgreSQL migrated to the latest schema, for the e2e tests of the run.
const setup = async (project: TestProject) => {
  const containerDefinition = new PostgreSqlContainer(IMAGE)
  const container = await containerDefinition
    .withDatabase(DATABASE)
    .withEnvironment({
      APP_MIGRATOR_PASSWORD: MIGRATOR.password,
      APP_READONLY_PASSWORD: 'readonly',
      APP_RUNTIME_PASSWORD: RUNTIME.password,
      POSTGRES_INITDB_ARGS: '--locale-provider=icu --icu-locale=und',
      TZ: 'GMT',
    })
    // The image sources, instead of running, an init script that is not executable.
    .withCopyFilesToContainer([{ mode: 0o755, source: ROLES_SCRIPT, target: '/docker-entrypoint-initdb.d/01-roles.sh' }])
    .start()
  const pool = new Pool({ database: DATABASE, host: container.getHost(), password: MIGRATOR.password, port: container.getPort(), user: MIGRATOR.username })

  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: MIGRATIONS_FOLDER })
  } finally {
    await pool.end()
  }

  project.provide('database', { ...RUNTIME, database: DATABASE, host: container.getHost(), port: container.getPort() })

  return async () => {
    await container.stop()
  }
}

export { setup }
