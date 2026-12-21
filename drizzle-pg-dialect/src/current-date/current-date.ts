import { sql } from 'drizzle-orm'

import { withSqlType } from '../expression/expression.ts'
import type { TypedSQL } from '../expression/expression.ts'

/**
 * `current_date`, the date the current transaction started, in the session `TimeZone`: every call in the same
 * transaction returns the same date.
 * Each call returns a new expression, which can't be changed by its other uses.
 *
 * @example
 * currentDate() // current_date
 * lte(t.day, currentDate()) // "t"."day" <= current_date
 * withDefault(plainDate('day').notNull(), currentDate())
 */
export function currentDate(): TypedSQL<Temporal.PlainDate, 'date'> {
  // node-postgres hands `date` values to Drizzle as text.
  return withSqlType(
    sql`current_date`.mapWith((value: string) => {
      return Temporal.PlainDate.from(value)
    }),
    'date'
  )
}
