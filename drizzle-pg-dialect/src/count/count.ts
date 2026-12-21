import { sql } from 'drizzle-orm'

import { aggregate } from '../aggregate/aggregate.ts'
import type {
  UnorderedAggregateSQL,
  UnorderedDistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import type { Distinct } from '../distinct/distinct.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** PostgreSQL returns a `bigint`, which node-postgres delivers as text. */
type CountResult = SQL<number>

/**
 * `count(*)`, `count(expression)` or `count(DISTINCT expression)`,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 *
 * @example
 * count() // count(*)
 * count(distinct(t.authorId)) // count(distinct "t"."author_id")
 * count().filter(isNull(t.deletedAt)) // count(*) filter (where "t"."deleted_at" is null)
 * count(t.id)
 *   .filter(isNull(t.deletedAt))
 *   .over(w => w.partitionBy(t.authorId).orderBy(desc(t.createdAt)).rowsBetween(preceding(2), currentRow))
 * // count("t"."id") filter (where ...) over (partition by ... order by ... desc rows between 2 preceding and current row)
 */
function count(
  expression: Distinct
): UnorderedDistinctAggregateSQL<CountResult>
function count(
  expression?: SQLWrapper
): UnorderedAggregateSQL<CountResult>
function count(
  expression?: SQLWrapper
):
  | UnorderedAggregateSQL<CountResult>
  | UnorderedDistinctAggregateSQL<CountResult> {
  return aggregate('count', expression ?? sql.raw('*'), Number)
}

export { count }
