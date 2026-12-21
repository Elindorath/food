import { Column, is, sql } from 'drizzle-orm'

import { Range } from '../columns/range-columns.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { withSqlType } from '../expression/expression.ts'
import type {
  ElementOf,
  TextValue,
  TypedSQL,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type BoundOf<R> = NonNullable<ElementOf<R>> extends Range<infer T> ? T : never

/** PostgreSQL type of a bound of data `T`, as date and time arithmetic reads it. */
type BoundSqlType<T> = T extends Temporal.PlainDate
  ? 'date'
  : T extends Date | Temporal.Instant | Temporal.PlainDateTime
    ? 'timestamp'
    : 'number'

/** Range column, as the custom columns of `rangeColumns.ts` define them. */
type RangeArgument<R> = R extends Distinct
  ? never
  : R extends Column
    ? [ElementOf<R>] extends [Range<unknown> | null]
        ? R
        : never
    : never

/** PostgreSQL type of the bounds of a range type, as date and time arithmetic reads it. */
function boundSqlType(rangeSqlType: string): 'date' | 'number' | 'timestamp' {
  if (rangeSqlType === 'daterange') {
    return 'date'
  }

  return (rangeSqlType === 'tsrange' || rangeSqlType === 'tstzrange')
    ? 'timestamp'
    : 'number'
}

/** `lower(argument)` or `upper(argument)`, a bound decoded as `range` decodes it for a range column. */
function caseOrBound(
  functionName: 'lower' | 'upper',
  argument: string | SQLWrapper
): SQL {
  const call = sql`${sql.raw(functionName)}(${argument})`

  if (!isRangeColumn(argument)) {
    return call
  }

  // The column parses ranges only: the bound is parsed as the one side of a range unbounded on the other.
  const decoded = call.mapWith(
    functionName === 'lower'
      ? (bound: string) => {
          return rangeOf(argument, `[${bound},)`).start
        }
      : (bound: string) => {
          return rangeOf(argument, `(,${bound})`).end
        }
  )

  return withSqlType(decoded, boundSqlType(argument.getSQLType()))
}

function isRangeColumn(argument: string | SQLWrapper): argument is Column {
  return is(argument, Column) && argument.getSQLType().endsWith('range')
}

/**
 * `lower(text)`, `text` in lower case, following the database locale. A string is sent as a parameter.
 * `lower(range)`, the lower bound of `range`, decoded as the range column decodes its bounds. It is `NULL` when the
 * range is, is empty, or has no lower bound. The PostgreSQL type of the bounds is registered as the type of the
 * result, which date and time arithmetic reads.
 *
 * @example
 * lower(t.email) // lower("t"."email")
 * eq(lower(t.email), lower(email)) // lower("t"."email") = lower($1)
 * lower(t.period) // lower("t"."period")
 */
function lower<T extends string | SQLWrapper>(
  text: TextValue<T>
): SQL<string | Extract<ElementOf<T>, null>>
function lower<R extends SQLWrapper>(
  range: RangeArgument<R>
): TypedSQL<BoundOf<R> | null, BoundSqlType<BoundOf<R>>>
function lower(argument: string | SQLWrapper): SQL {
  return caseOrBound('lower', argument)
}

/** The range `column` decodes from `text`. */
function rangeOf(column: Column, text: string): Range<unknown> {
  const range: unknown = column.mapFromDriverValue(text)

  if (!(range instanceof Range)) {
    throw new TypeError(`Column "${column.name}" doesn't decode ranges`)
  }

  return range
}

/**
 * `upper(text)`, `text` in upper case, following the database locale. A string is sent as a parameter.
 * `upper(range)`, the upper bound of `range`, decoded as the range column decodes its bounds: excluded from the
 * half-open ranges of `rangeColumns.ts`. It is `NULL` when the range is, is empty, or has no upper bound. The
 * PostgreSQL type of the bounds is registered as the type of the result, which date and time arithmetic reads.
 *
 * @example
 * upper(t.code) // upper("t"."code")
 * upper(t.period) // upper("t"."period")
 */
function upper<T extends string | SQLWrapper>(
  text: TextValue<T>
): SQL<string | Extract<ElementOf<T>, null>>
function upper<R extends SQLWrapper>(
  range: RangeArgument<R>
): TypedSQL<BoundOf<R> | null, BoundSqlType<BoundOf<R>>>
function upper(argument: string | SQLWrapper): SQL {
  return caseOrBound('upper', argument)
}

export { lower, upper }
