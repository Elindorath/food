// The declarations the typed rule tests start from: a table, and a database that knows it.
export const PRELUDE = `import { sql } from 'drizzle-orm'
import { index, integer, pgTable, text } from 'drizzle-orm/pg-core'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'

const recipe = pgTable('recipe', { id: integer().primaryKey(), name: text() })
declare const db: NodePgDatabase<{ recipe: typeof recipe }>
export { index, recipe, sql }
`
