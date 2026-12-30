import { readFile } from 'node:fs/promises'
import process from 'node:process'
import { parseArgs } from 'node:util'

import { drizzle } from 'drizzle-orm/node-postgres'
import { PostgresClient } from 'drizzle-pg-dialect/postgres-client'
import { Pool } from 'pg'
import * as z from 'zod'

import { getDatabaseConfig, getMigrationCredentials } from '../config/database-config.ts'
import { importIngredients } from '../ingredient-import/import-ingredients.ts'
import { ingredientFileSchema } from '../ingredient-import/ingredient-file-schema.ts'

/*
 * `yarn db:import-ingredients <file>`: the ingredients of the file `yarn export-food` writes in `nutrition-data`.
 * After the seed, which gives the units and the aisles. The file is not in this public repository: see `DECISIONS.md`.
 */
const { positionals } = parseArgs({ allowPositionals: true })
const [path] = positionals

if (path === undefined) {
  throw new Error('Usage: yarn db:import-ingredients <file>')
}

const file = ingredientFileSchema.safeParse(JSON.parse(await readFile(path, 'utf8')))

if (!file.success) {
  throw new Error(`Invalid file:\n${z.prettifyError(file.error)}`)
}

const databaseConfig = getDatabaseConfig()
const migrationCredentials = getMigrationCredentials()

// The owner of the tables, as for the seed.
const pool = new Pool({
  Client: PostgresClient,
  database: databaseConfig.database,
  host: databaseConfig.host,
  options: '-c DateStyle=ISO -c IntervalStyle=postgres',
  password: migrationCredentials.password,
  port: databaseConfig.port,
  ssl: databaseConfig.useTLS ? { rejectUnauthorized: false } : false,
  user: migrationCredentials.username,
})

try {
  const report = await drizzle(pool, { casing: 'snake_case' }).transaction(async (transaction) => {
    return importIngredients(transaction, file.data.ingredients)
  })

  process.stdout.write(`${JSON.stringify(report)}\n`)
} finally {
  await pool.end()
}
