import { aggregate } from '../aggregate/aggregate.ts'
import type {
  UnorderedAggregateSQL,
  UnorderedDistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import type { Distinct } from '../distinct/distinct.ts'
import type { TypedArgument } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Boolean, custom columns included, without `distinct()`, which doesn't change the result. */
type BooleanArgument<E> = E extends Distinct
  ? never
  : TypedArgument<E, 'PgBoolean', boolean | null, boolean | null>

/** `NULL` when no row is aggregated, or when every aggregated value is `NULL`. */
type BoolResult = SQL<boolean | null>

/**
 * `bool_and(expression)`, true when every non-null value is true,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 *
 * @example
 * boolAnd(t.isPublished) // bool_and("t"."is_published")
 * boolAnd(isNull(t.deletedAt)).over(w => w.partitionBy(t.authorId))
 * // bool_and("t"."deleted_at" is null) over (partition by "t"."author_id")
 */
function boolAnd<E extends SQLWrapper>(
  expression: BooleanArgument<E>
): UnorderedAggregateSQL<BoolResult>
function boolAnd(
  expression: SQLWrapper
): UnorderedAggregateSQL<BoolResult> | UnorderedDistinctAggregateSQL<BoolResult> {
  return booleanAggregate('bool_and', expression)
}

function booleanAggregate(
  functionName: 'bool_and' | 'bool_or',
  expression: SQLWrapper
): UnorderedAggregateSQL<BoolResult> | UnorderedDistinctAggregateSQL<BoolResult> {
  return aggregate(functionName, expression, (value) => {
    if (value !== null && typeof value !== 'boolean') {
      throw new TypeError(`Expected a PostgreSQL boolean, got ${typeof value}`)
    }

    return value
  })
}

/**
 * `bool_or(expression)`, true when at least one non-null value is true,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 *
 * @example
 * boolOr(t.isPublished) // bool_or("t"."is_published")
 * boolOr(isNull(t.deletedAt)).filter(eq(t.authorId, 3))
 * // bool_or("t"."deleted_at" is null) filter (where "t"."author_id" = $1)
 */
function boolOr<E extends SQLWrapper>(
  expression: BooleanArgument<E>
): UnorderedAggregateSQL<BoolResult>
function boolOr(
  expression: SQLWrapper
): UnorderedAggregateSQL<BoolResult> | UnorderedDistinctAggregateSQL<BoolResult> {
  return booleanAggregate('bool_or', expression)
}

export { boolAnd, boolOr }
