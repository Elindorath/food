import { sql } from 'drizzle-orm'

import {
  formatPostgresInterval,
  parsePostgresInterval,
} from '../columns/temporal-columns.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { withSqlType } from '../expression/expression.ts'
import type {
  ElementOf,
  NumericColumnType,
  TypedArgument,
  TypedSQL,
} from '../expression/expression.ts'

import type BigNumber from 'bignumber.js'
import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * `interval '...'`, {@link intervalOf} with `duration` written in the SQL instead of sent as a parameter, for SQL
 * that can't hold one, such as a column default. The text only holds numbers and unit names.
 *
 * @example
 * withDefault(instant('expires_at'), add(now(), intervalLiteral(lifetime))) // default (now() + interval '7 days')
 */
function intervalLiteral(
  duration: Temporal.Duration
): TypedSQL<Temporal.Duration, 'interval'> {
  return withSqlType(
    sql
      .raw(`interval '${formatPostgresInterval(duration)}'`)
      .mapWith(parsePostgresInterval),
    'interval'
  )
}

/**
 * `$1::interval`, `duration` sent as a parameter, encoded as the `duration()` columns encode it: truncated to the
 * microsecond.
 * The value is decoded to a `Temporal.Duration`, and `interval` is registered as its type: it can be compared to an
 * interval expression, where a `Temporal.Duration` value is otherwise sent unencoded, or used in date and time
 * arithmetic.
 *
 * @example
 * gt(subtract(now(), t.createdAt), intervalOf(Temporal.Duration.from({ days: 7 })))
 * // ((now() - "t"."created_at") > $1::interval)
 */
function intervalOf(
  duration: Temporal.Duration
): TypedSQL<Temporal.Duration, 'interval'> {
  return withSqlType(
    sql`${formatPostgresInterval(duration)}::interval`.mapWith(
      parsePostgresInterval
    ),
    'interval'
  )
}

/** Fields of `make_interval`, in the order of its parameters. */
const intervalFields = [
  'years',
  'months',
  'weeks',
  'days',
  'hours',
  'mins',
  'secs',
] as const

type IntegerColumnType = 'PgInteger' | 'PgSerial' | 'PgSmallInt' | 'PgSmallSerial'

/**
 * Number value or expression outside `distinct()` for a field: an integer for all of them, any number for `secs`,
 * custom columns included for their `BigNumber` data. The SQL type of other custom columns is unknown.
 */
type IntervalComponent<Field, C> = C extends number
  ? C
  : C extends Distinct
    ? never
    : C extends SQLWrapper
      ? Field extends 'secs'
        ? TypedArgument<
          C,
          NumericColumnType,
          number | BigNumber | null,
          BigNumber | null
        >
        : TypedArgument<C, IntegerColumnType, number | null>
      : never

/** `C`, with `never` for the keys that aren't fields and the values that don't fit their field. */
type IntervalComponents<C> = {
  [Field in keyof C]: Field extends IntervalField
    ? IntervalComponent<Field, C[Field]>
    : never
}

type IntervalField = typeof intervalFields[number]

type NullOfComponents<C> = {
  [Field in keyof C]: C[Field] extends SQLWrapper
    ? Extract<ElementOf<C[Field]>, null>
    : never
}[keyof C]

/**
 * `make_interval(field => value, ...)`, the interval made of the given fields, the others being zero.
 *
 * `secs` is a number of seconds, possibly fractional; the other fields are integers. Each is a value, sent as a
 * parameter, or a number expression.
 * The value is decoded to a `Temporal.Duration`, and `interval` is registered as its type, for date and time
 * arithmetic. It is `NULL` when a field is.
 *
 * @example
 * makeInterval({ days: t.dayCount, hours: 2 }) // make_interval(days => "t"."day_count", hours => $1)
 * add(t.startsAt, makeInterval({ mins: t.delay })) // ("t"."starts_at" + make_interval(mins => "t"."delay"))
 */
function makeInterval<
  C extends { [Field in IntervalField]?: number | SQLWrapper }
>(
  components: IntervalComponents<C>
): TypedSQL<NullOfComponents<C> | Temporal.Duration, 'interval'>
function makeInterval(components: {
  [Field in IntervalField]?: number | SQLWrapper
}): SQL {
  const fields = intervalFields.flatMap((field) => {
    const value = components[field]

    return value === undefined ? [] : [sql`${sql.raw(field)} => ${value}`]
  })

  return withSqlType(
    sql`make_interval(${sql.join(fields, sql.raw(', '))})`.mapWith(
      parsePostgresInterval
    ),
    'interval'
  )
}

export { intervalLiteral, intervalOf, makeInterval }
