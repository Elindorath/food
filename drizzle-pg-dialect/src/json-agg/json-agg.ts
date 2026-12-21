import { sql } from 'drizzle-orm'

import { arrayAggregate } from '../aggregate/aggregate.ts'
import type {
  AggregateSQL,
  ArrayDecoding,
  DistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { jsonValueDecoder } from '../expression/expression.ts'
import type { ElementOf } from '../expression/expression.ts'
import { jsonArray } from '../parse-json/parse-json.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** `NULL` when no row is aggregated. */
type JsonAggResult<T> = SQL<T[] | null>

const jsonDecoding: ArrayDecoding = {
  elementDecoder: jsonValueDecoder,
  parse: (text) => {
    return jsonArray(text)
  },
}

/**
 * `'[]'`, the fallback of an aggregate that aggregates no row.
 *
 * @example
 * coalesce(jsonAgg(t.title), emptyJsonArray) // coalesce(json_agg("t"."title"), '[]')
 */
const emptyJsonArray = sql<never[]>`'[]'`

/**
 * `json_agg([DISTINCT] expression [ORDER BY ...])`,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 *
 * Elements are decoded from their JSON representation: a number a JavaScript `number` can't hold exactly, such
 * as a `numeric` or a `bigint`, reaches its decoder as its text.
 *
 * @example
 * jsonAgg(t.title) // json_agg("t"."title")
 * jsonAgg(distinct(t.title)).orderBy(t.title) // json_agg(distinct "t"."title" order by "t"."title")
 * jsonAgg(jsonBuildObject({ id: t.id })).orderBy(t.position).filter(isNull(t.deletedAt))
 * // json_agg(json_build_object(...) order by "t"."position") filter (where "t"."deleted_at" is null)
 * jsonAgg(t.title).over(w => w.partitionBy(t.authorId).orderBy(t.createdAt))
 * // json_agg("t"."title") over (partition by ... order by ...)
 */
function jsonAgg<E extends SQLWrapper>(
  expression: Distinct<E>
): DistinctAggregateSQL<JsonAggResult<ElementOf<E>>>
function jsonAgg<E extends SQLWrapper>(
  expression: E
): AggregateSQL<JsonAggResult<ElementOf<E>>>
function jsonAgg(
  expression: SQLWrapper
):
  | AggregateSQL<JsonAggResult<unknown>>
  | DistinctAggregateSQL<JsonAggResult<unknown>> {
  return arrayAggregate('json_agg', expression, jsonDecoding)
}

/**
 * `jsonb_agg([DISTINCT] expression [ORDER BY ...])`, as {@link jsonAgg} with `jsonb`.
 *
 * Elements are decoded from their JSON representation: a number a JavaScript `number` can't hold exactly, such
 * as a `numeric` or a `bigint`, reaches its decoder as its text.
 *
 * @example
 * jsonbAgg(t.title) // jsonb_agg("t"."title")
 * jsonbAgg(distinct(t.title)).orderBy(t.title) // jsonb_agg(distinct "t"."title" order by "t"."title")
 */
function jsonbAgg<E extends SQLWrapper>(
  expression: Distinct<E>
): DistinctAggregateSQL<JsonAggResult<ElementOf<E>>>
function jsonbAgg<E extends SQLWrapper>(
  expression: E
): AggregateSQL<JsonAggResult<ElementOf<E>>>
function jsonbAgg(
  expression: SQLWrapper
):
  | AggregateSQL<JsonAggResult<unknown>>
  | DistinctAggregateSQL<JsonAggResult<unknown>> {
  return arrayAggregate('jsonb_agg', expression, jsonDecoding)
}

export { emptyJsonArray, jsonAgg, jsonbAgg }
