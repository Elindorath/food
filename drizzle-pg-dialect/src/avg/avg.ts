import { aggregate, arithmeticDecoder } from '../aggregate/aggregate.ts'
import type {
  ArithmeticArgument,
  ArithmeticResult,
  UnorderedAggregateSQL,
  UnorderedDistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import type { Distinct } from '../distinct/distinct.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * `avg([DISTINCT] expression)`, followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 *
 * `expression` must be a number or an interval, a custom column included when its data is a `Temporal.Duration` or a
 * `BigNumber`. The result of a custom column is decoded as the column decodes its values.
 * The interval of another column is the string node-postgres returns. A number result is decoded to a `BigNumber`:
 * the `numeric` average of integers and `numeric` values, and the `double precision` average of `real` and
 * `double precision` values.
 *
 * @example
 * avg(t.price) // avg("t"."price")
 * avg(distinct(t.price)) // avg(distinct "t"."price")
 * avg(t.price).filter(isNull(t.deletedAt)).over(w => w.partitionBy(t.authorId))
 * // avg("t"."price") filter (where "t"."deleted_at" is null) over (partition by "t"."author_id")
 */
function avg<E extends SQLWrapper>(
  expression: ArithmeticArgument<Distinct<E>>
): UnorderedDistinctAggregateSQL<ArithmeticResult<E>>
function avg<E extends SQLWrapper>(
  expression: ArithmeticArgument<E>
): UnorderedAggregateSQL<ArithmeticResult<E>>
function avg(
  expression: SQLWrapper
): UnorderedAggregateSQL<SQL> | UnorderedDistinctAggregateSQL<SQL> {
  return aggregate('avg', expression, arithmeticDecoder(expression))
}

export { avg }
