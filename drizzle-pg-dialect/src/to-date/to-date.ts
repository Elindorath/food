import { sql } from 'drizzle-orm'

import { withSqlType } from '../expression/expression.ts'
import type {
  ElementOf,
  TextValue,
  TypedSQL,
} from '../expression/expression.ts'
import type { ParsingFormat } from '../format-template/format-template.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type NullOf<E> = Extract<ElementOf<E>, null>

/**
 * `to_date(text, format)`, the date `text` describes following `format`, a PostgreSQL formatting template.
 * PostgreSQL raises an error when `text` doesn't follow it.
 *
 * A string is sent as a parameter. Outside double quotes, letters of a literal `format` must form date and time
 * patterns. A format built at runtime is passed as an expression, such as ``sql`${format}` ``.
 * The `date` value is decoded to a `Temporal.PlainDate`.
 *
 * @example
 * toDate(t.label, 'DD/MM/YYYY') // to_date("t"."label", $1)
 * toDate('2 January 2024', 'DD TMMonth YYYY') // to_date($1, $2)
 */
function toDate<
  T extends string | SQLWrapper,
  F extends string | SQLWrapper
>(
  text: TextValue<T>,
  format: ParsingFormat<'to_date', F>
): TypedSQL<NullOf<F> | NullOf<T> | Temporal.PlainDate, 'date'>
function toDate(
  text: string | SQLWrapper,
  format: string | SQLWrapper
): SQL {
  // node-postgres hands `date` values to Drizzle as text.
  return withSqlType(
    sql`to_date(${text}, ${format})`.mapWith((date: string) => {
      return Temporal.PlainDate.from(date)
    }),
    'date'
  )
}

export { toDate }
