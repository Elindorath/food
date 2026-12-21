import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import { withSqlType } from '../expression/expression.ts'
import type {
  CustomNumberData,
  ElementOf,
  NumberData,
  NumericColumnType,
  TextValue,
  TypedArgument,
  TypedSQL,
} from '../expression/expression.ts'
import type { ParsingFormat } from '../format-template/format-template.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Number of seconds, custom columns included for their numeric data. */
type EpochArgument<E> = E extends Distinct
  ? never
  : TypedArgument<
    E,
    NumericColumnType,
    NumberData | null,
    CustomNumberData | null
  >

type NullOf<E> = Extract<ElementOf<E>, null>

/**
 * `to_timestamp(epochSeconds)`, the instant `epochSeconds` seconds after the Unix epoch.
 * `to_timestamp(text, format)`, the instant `text` describes following `format`, a PostgreSQL formatting template:
 * PostgreSQL raises an error when `text` doesn't follow it. Without a time zone in `text`, the session `TimeZone`
 * applies.
 *
 * A number or a string is sent as a parameter. Outside double quotes, letters of a literal `format` must form date
 * and time patterns. A format built at runtime is passed as an expression, such as ``sql`${format}` ``.
 * The `timestamp with time zone` value is decoded to a `Temporal.Instant`.
 *
 * @example
 * toTimestamp(t.epoch) // to_timestamp("t"."epoch")
 * toTimestamp(t.label, 'DD/MM/YYYY HH24:MI') // to_timestamp("t"."label", $1)
 */
function toTimestamp(
  epochSeconds: number
): TypedSQL<Temporal.Instant, 'timestamp'>
function toTimestamp<E extends SQLWrapper>(
  epochSeconds: EpochArgument<E>
): TypedSQL<NullOf<E> | Temporal.Instant, 'timestamp'>
function toTimestamp<
  T extends string | SQLWrapper,
  F extends string | SQLWrapper
>(
  text: TextValue<T>,
  format: ParsingFormat<'to_timestamp', F>
): TypedSQL<NullOf<F> | NullOf<T> | Temporal.Instant, 'timestamp'>
function toTimestamp(
  value: number | string | SQLWrapper,
  format?: string | SQLWrapper
): SQL {
  const call = format === undefined
    ? sql`to_timestamp(${value})`
    : sql`to_timestamp(${value}, ${format})`

  // node-postgres hands `timestamp with time zone` values to Drizzle as text.
  return withSqlType(
    call.mapWith((instant: string) => {
      return Temporal.Instant.from(instant)
    }),
    'timestamp'
  )
}

export { toTimestamp }
