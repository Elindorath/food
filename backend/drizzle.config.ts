import { existsSync } from 'node:fs'
import process from 'node:process'

import { defineConfig } from 'drizzle-kit'

import { getDatabaseConfig, getMigrationCredentials } from './src/config/database-config.ts'

// drizzle-kit takes no Node option: the local `.env` is loaded here. A variable already set wins over it.
// eslint-disable-next-line n/no-sync -- drizzle-kit reads this module synchronously.
if (existsSync('.env')) {
  process.loadEnvFile('.env')
}

const databaseConfig = getDatabaseConfig()
const migrationCredentials = getMigrationCredentials()

export default defineConfig({
  dbCredentials: {
    /* eslint-disable perfectionist/sort-objects -- For better readability */
    host: databaseConfig.host,
    port: databaseConfig.port,
    user: migrationCredentials.username,
    password: migrationCredentials.password,
    database: databaseConfig.database,
    ssl: databaseConfig.useTLS,
    /* eslint-enable */
  },
  dialect: 'postgresql',
  introspect: {
    casing: 'camel',
  },
  out: './.drizzle',
  schema: './src/database/schema/**/!(*.spec).ts',
  strict: true,
  verbose: true,
})
