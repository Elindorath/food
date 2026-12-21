import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import type {
  CustomNumberData,
  ElementOf,
  NumberData,
  NumericColumnType,
  TypedArgument,
} from '../expression/expression.ts'
import type { ToCharFormat } from '../format-template/format-template.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Number, date or time, custom columns included for their numeric or Temporal data. */
type FormattableArgument<E> = E extends Distinct
  ? never
  : TypedArgument<
    E,
    FormattableColumnType,
    FormattableData | null,
    CustomNumberData | TemporalValue | null
  >

/** Column types `to_char` formats: numbers, dates and times, `date` and `time` through their implicit casts. */
type FormattableColumnType =
  | 'PgDate'
  | 'PgDateString'
  | 'PgInterval'
  | 'PgTime'
  | 'PgTimestamp'
  | 'PgTimestampString'
  | NumericColumnType

type FormattableData = Date | NumberData | TemporalValue

type NullOf<E> = Extract<ElementOf<E>, null>

type TemporalValue =
  | Temporal.Duration
  | Temporal.Instant
  | Temporal.PlainDate
  | Temporal.PlainDateTime
  | Temporal.PlainTime

/**
 * `to_char(value, format)`, `value` written as text following `format`, a PostgreSQL formatting template.
 *
 * `format` is a string literal, sent as a parameter, or a text expression. Outside double quotes, letters of a literal
 * must form patterns that `to_char` reads for the type of `value`: numeric patterns for a number, date and time
 * patterns otherwise. PostgreSQL copies any other text, partly read as patterns: `'Today'` holds `day`.
 * A format built at runtime is passed as an expression, such as ``sql`${format}` ``.
 * `timestamp with time zone` values are written in the session `TimeZone`, and `TM`-prefixed patterns in its
 * `lc_time` language.
 * The result is `NULL` when `value` or `format` is.
 *
 * @example
 * toChar(t.createdAt, 'YYYY-MM-DD') // to_char("t"."created_at", $1)
 * toChar(t.price, 'FM999G990D00') // to_char("t"."price", $1)
 * toChar(t.day, 'FMDay DD "de" TMMonth') // to_char("t"."day", $1)
 */
function toChar<E extends SQLWrapper, F extends string | SQLWrapper>(
  value: FormattableArgument<E>,
  format: ToCharFormat<E, F>
): SQL<string | NullOf<E> | NullOf<F>>
function toChar(value: SQLWrapper, format: string | SQLWrapper): SQL {
  return sql`to_char(${value}, ${format})`
}

export { toChar }
