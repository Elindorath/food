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
 * `sum([DISTINCT] expression)`, followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 *
 * `expression` must be a number or an interval, a custom column included when its data is a `Temporal.Duration` or a
 * `BigNumber`. The result of a custom column is decoded as the column decodes its values.
 * The interval of another column is the string node-postgres returns. A number result is decoded to a `BigNumber`:
 * the `bigint` sum of `smallint` and `integer` values, the `numeric` sum of `bigint` and `numeric` values, and the
 * sum of `real` and `double precision` values, of their type.
 *
 * @example
 * sum(t.price) // sum("t"."price")
 * sum(distinct(t.price)) // sum(distinct "t"."price")
 * sum(t.price).filter(isNull(t.deletedAt)).over(w => w.partitionBy(t.authorId))
 * // sum("t"."price") filter (where "t"."deleted_at" is null) over (partition by "t"."author_id")
 */
function sum<E extends SQLWrapper>(
  expression: ArithmeticArgument<Distinct<E>>
): UnorderedDistinctAggregateSQL<ArithmeticResult<E>>
function sum<E extends SQLWrapper>(
  expression: ArithmeticArgument<E>
): UnorderedAggregateSQL<ArithmeticResult<E>>
function sum(
  expression: SQLWrapper
): UnorderedAggregateSQL<SQL> | UnorderedDistinctAggregateSQL<SQL> {
  return aggregate('sum', expression, arithmeticDecoder(expression))
}

export { sum }
