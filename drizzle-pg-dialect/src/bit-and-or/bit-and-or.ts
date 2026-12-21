import { valueAggregate } from '../aggregate/aggregate.ts'
import type {
  UnorderedAggregateSQL,
  UnorderedDistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import type { Distinct } from '../distinct/distinct.ts'
import type {
  BitColumnType,
  BitData,
  ElementOf,
  TypedArgument,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * Integer or bit string, without `distinct()`, which doesn't change the result.
 * Custom columns are accepted for their `number` or `bigint` data.
 */
type BitArgument<E> = E extends Distinct
  ? never
  : TypedArgument<
    E,
    BitColumnType,
    BitData | null,
    bigint | number | null
  >

/** `NULL` when no row is aggregated, or when every aggregated value is `NULL`. */
type BitResult<E> = SQL<ElementOf<E> | null>

/**
 * `bit_and(expression)`, the bitwise AND of the non-null values,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 * Values of a column are decoded as the column decodes them.
 *
 * @example
 * bitAnd(t.permissions) // bit_and("t"."permissions")
 * bitAnd(t.permissions).over(w => w.partitionBy(t.groupId))
 * // bit_and("t"."permissions") over (partition by "t"."group_id")
 */
function bitAnd<E extends SQLWrapper>(
  expression: BitArgument<E>
): UnorderedAggregateSQL<BitResult<E>>
function bitAnd(
  expression: SQLWrapper
): UnorderedAggregateSQL<SQL> | UnorderedDistinctAggregateSQL<SQL> {
  return valueAggregate('bit_and', expression)
}

/**
 * `bit_or(expression)`, the bitwise OR of the non-null values,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 * Values of a column are decoded as the column decodes them.
 *
 * @example
 * bitOr(t.permissions) // bit_or("t"."permissions")
 * bitOr(t.permissions).filter(isNull(t.revokedAt))
 * // bit_or("t"."permissions") filter (where "t"."revoked_at" is null)
 */
function bitOr<E extends SQLWrapper>(
  expression: BitArgument<E>
): UnorderedAggregateSQL<BitResult<E>>
function bitOr(
  expression: SQLWrapper
): UnorderedAggregateSQL<SQL> | UnorderedDistinctAggregateSQL<SQL> {
  return valueAggregate('bit_or', expression)
}

export { bitAnd, bitOr }
