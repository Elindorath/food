import { sql } from 'drizzle-orm'

import { withSqlType } from '../expression/expression.ts'
import type { TypedSQL } from '../expression/expression.ts'

/**
 * `now()`, the start time of the current transaction: every call in the same transaction returns the same instant.
 * Each call returns a new expression, which can't be changed by its other uses.
 *
 * @example
 * now() // now()
 * lte(t.expiresAt, now()) // "t"."expires_at" <= now()
 * withDefault(instant('created_at').notNull(), now())
 */
export function now(): TypedSQL<Temporal.Instant, 'timestamp'> {
  // node-postgres hands `timestamp with time zone` values to Drizzle as text.
  return withSqlType(
    sql`now()`.mapWith((value: string) => {
      return Temporal.Instant.from(value)
    }),
    'timestamp'
  )
}
