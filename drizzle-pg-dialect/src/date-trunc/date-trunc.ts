import { sql } from 'drizzle-orm'

import { operandKind } from '../arithmetic/temporal.ts'
import type { OperandKindOf } from '../arithmetic/temporal.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { valueDecoder, withSqlTypeOf } from '../expression/expression.ts'
import type {
  ElementOf,
  SqlTypeOf,
  TypedSQL,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Precisions `date_trunc` truncates to. */
type DateTruncField =
  | 'century'
  | 'day'
  | 'decade'
  | 'hour'
  | 'microseconds'
  | 'millennium'
  | 'milliseconds'
  | 'minute'
  | 'month'
  | 'quarter'
  | 'second'
  | 'week'
  | 'year'

/**
 * `timestamp`, `date` or `interval` expression outside `distinct()`: a column, or an expression whose PostgreSQL type
 * is registered, such as `now()`.
 */
type TruncatedSource<S> = S extends Distinct
  ? never
  : S extends SQLWrapper
    ? [OperandKindOf<S>] extends [never]
        ? never
        : [OperandKindOf<S>] extends ['date' | 'interval' | 'timestamp']
            ? S
            : never
    : never

/** `timestamp with time zone` source, as its `Temporal.Instant` data tells. */
type ZonedSource<S> = [NonNullable<ElementOf<S>>] extends [Temporal.Instant]
  ? TruncatedSource<S>
  : never

/**
 * `date_trunc(field, source [, timeZone])`, `source` truncated to the precision of `field`: the values of finer
 * fields are set to zero, and to one for days and months. Weeks start on Monday.
 *
 * `field` and `timeZone` are sent as parameters. A `timestamp with time zone` is truncated in the session `TimeZone`,
 * or in `timeZone`, an IANA identifier.
 * PostgreSQL has no `date_trunc` for a `date`: it is truncated as a `timestamp`, cast back to a `date`.
 * The result has the type of `source`, decoded as `source` decodes its values, and registered as its type.
 *
 * @example
 * dateTrunc('month', t.createdAt) // date_trunc($1, "t"."created_at")
 * dateTrunc('day', t.startsAt, 'Europe/Paris') // date_trunc($1, "t"."starts_at", $2)
 * dateTrunc('month', t.day) // date_trunc($1, "t"."day"::timestamp)::date
 */
function dateTrunc<S extends SQLWrapper>(
  field: DateTruncField,
  source: TruncatedSource<S>
): TypedSQL<ElementOf<S>, SqlTypeOf<S>>
function dateTrunc<S extends SQLWrapper>(
  field: DateTruncField,
  source: ZonedSource<S>,
  timeZone: string
): TypedSQL<ElementOf<S>, SqlTypeOf<S>>
function dateTrunc(
  field: DateTruncField,
  source: SQLWrapper,
  timeZone?: string
): SQL {
  const truncated = dateTruncSql(field, source, timeZone)

  return withSqlTypeOf(truncated.mapWith(valueDecoder(source)), source)
}

function dateTruncSql(
  field: DateTruncField,
  source: SQLWrapper,
  timeZone: string | undefined
): SQL {
  if (operandKind(source) === 'date') {
    return sql`date_trunc(${field}, ${source}::timestamp)::date`
  }

  if (timeZone === undefined) {
    return sql`date_trunc(${field}, ${source})`
  }

  return sql`date_trunc(${field}, ${source}, ${timeZone})`
}

export { dateTrunc }
export type { DateTruncField }
