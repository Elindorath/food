import { valueAggregate } from '../aggregate/aggregate.ts'
import type {
  UnorderedAggregateSQL,
  UnorderedDistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import type { Distinct } from '../distinct/distinct.ts'
import type {
  ArithmeticColumnType,
  ElementOf,
  SqlTypeOf,
  TextColumnType,
  TypedArgument,
  TypedSQL,
} from '../expression/expression.ts'

import type BigNumber from 'bignumber.js'
import type { Column, SQL, SQLWrapper } from 'drizzle-orm'

/**
 * Number, string, date/time, enum, interval, inet, or array of them, as `min` and `max` accept.
 * No `distinct()`: it doesn't change the result.
 */
type ComparableArgument<E> = E extends Distinct
  ? never
  : E extends Column
    ? IsComparable<ComparedConfig<E['_']>> extends true
      ? E
      : never
    : TypedArgument<
      E,
      ComparableColumnType,
          ComparableValue | ComparableValue[]
    >

type ComparableColumnType =
  | 'PgDate'
  | 'PgDateString'
  | 'PgEnumColumn'
  | 'PgEnumObjectColumn'
  | 'PgInet'
  | 'PgTime'
  | 'PgTimestamp'
  | 'PgTimestampString'
  | ArithmeticColumnType
  | TextColumnType

type ComparableValue =
  | bigint
  | number
  | string
  | BigNumber
  | Date
  | Temporal.Duration
  | Temporal.Instant
  | Temporal.PlainDate
  | Temporal.PlainDateTime
  | Temporal.PlainTime
  | null

/** Type config of the elements for array columns, of the column otherwise. */
type ComparedConfig<C> = C extends {
  baseBuilder: { _: infer Base; };
  columnType: 'PgArray';
}
  ? ComparedConfig<Base>
  : C

/** Custom columns are compared by their data. */
type IsComparable<C> = C extends {
  columnType: 'PgCustomColumn';
  // eslint-disable-next-line id-denylist -- Key of the config drizzle's `customType` gives a custom column.
  data: infer Data;
}
  ? [Data] extends [ComparableValue]
      ? true
      : false
  : C extends { columnType: ComparableColumnType; }
    ? true
    : false

/**
 * `NULL` when no row is aggregated, or when every aggregated value is `NULL`.
 * The PostgreSQL type of `E` is registered as its own.
 */
type MinMaxResult<E> = TypedSQL<ElementOf<E> | null, SqlTypeOf<E>>

/**
 * `max(expression)`, followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 * Values of a column are decoded as the column decodes them. The PostgreSQL type of `expression` is registered as the
 * type of the result, which date and time arithmetic reads.
 *
 * @example
 * max(t.createdAt) // max("t"."created_at")
 * max(t.price).filter(isNull(t.deletedAt)).over(w => w.partitionBy(t.authorId))
 * // max("t"."price") filter (where "t"."deleted_at" is null) over (partition by "t"."author_id")
 */
function max<E extends SQLWrapper>(
  expression: ComparableArgument<E>
): UnorderedAggregateSQL<MinMaxResult<E>>
function max(
  expression: SQLWrapper
):
  | UnorderedAggregateSQL<SQL>
  | UnorderedDistinctAggregateSQL<SQL> {
  return valueAggregate('max', expression)
}

/**
 * `min(expression)`, followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 * Values of a column are decoded as the column decodes them. The PostgreSQL type of `expression` is registered as the
 * type of the result, which date and time arithmetic reads.
 *
 * @example
 * min(t.createdAt) // min("t"."created_at")
 * min(t.price).filter(isNull(t.deletedAt)).over(w => w.partitionBy(t.authorId))
 * // min("t"."price") filter (where "t"."deleted_at" is null) over (partition by "t"."author_id")
 */
function min<E extends SQLWrapper>(
  expression: ComparableArgument<E>
): UnorderedAggregateSQL<MinMaxResult<E>>
function min(
  expression: SQLWrapper
):
  | UnorderedAggregateSQL<SQL>
  | UnorderedDistinctAggregateSQL<SQL> {
  return valueAggregate('min', expression)
}

export { max, min }
