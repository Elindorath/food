import { isSQLWrapper, sql } from 'drizzle-orm'

import type { Aggregate } from '../aggregate/aggregate.ts'
import { valueDecoder } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * `Q`, or `never` when it may not return exactly one row: its value isn't an aggregate, it has a clause among
 * {@link RowCountClause}, or it is dynamic, as its clauses aren't known then.
 */
type AggregateQuery<Q extends ValueQuery> = Q['_']['selection']['value'] extends Aggregate
  ? Q['_']['dynamic'] extends false
    ? [Extract<Q['_']['excludedMethods'], RowCountClause>] extends [never]
        ? Q
        : never
    : never
  : never

/** Clauses after which an aggregate query can return no row, or several. Set operations add `groupBy` and `having`. */
type RowCountClause = 'groupBy' | 'having' | 'limit' | 'offset'

type ValueOf<Q extends ValueQuery> = Q['_']['result'][number]['value']

/** Select query of a single `value`, as `queryBuilder.select({ value })` builds it. */
type ValueQuery = SQLWrapper & {
  _: {
    dynamic: boolean;
    excludedMethods: string;
    result: Array<{ value: unknown; }>;
    // At runtime, the selected expressions. Typed without their own type when they are SQL expressions.
    selectedFields: unknown;
    selection: { value: SQLWrapper; };
  };
}

/**
 * `(query)`, the aggregate `query` selects, decoded as it: without `GROUP BY`, an aggregate query returns one row, even
 * when it aggregates no row. Its value is then the one of the aggregate over no row, such as `NULL` for `avg`.
 *
 * @example
 * aggregateSubquery(queryBuilder.select({ value: count() }).from(t).where(...)) // (select count(*) from "t" where ...)
 * coalesce(aggregateSubquery(queryBuilder.select({ value: jsonAgg(t.title) }).from(t)), emptyJsonArray)
 */
function aggregateSubquery<Q extends ValueQuery>(query: AggregateQuery<Q>): SQL<ValueOf<Q>> {
  return decodedAsValue(sql<ValueOf<Q>>`${query}`, query)
}

// The subquery has no decoder of its own.
function decodedAsValue<T>(subquery: SQL<T>, query: ValueQuery): SQL<T> {
  const fields = query._.selectedFields

  if (typeof fields !== 'object' || fields === null || !('value' in fields) || !isSQLWrapper(fields.value)) {
    throw new TypeError('Expected a query selecting a `value` expression')
  }

  subquery.mapWith(valueDecoder(fields.value))

  return subquery
}

/**
 * `(query)`, the value `query` selects, decoded as its selected expression. `NULL` when `query` returns no row;
 * PostgreSQL raises an error when it returns several. Use {@link aggregateSubquery} for an aggregate.
 *
 * @example
 * scalarSubquery(queryBuilder.select({ value: t.title }).from(t).where(...)) // (select "title" from "t" where ...)
 */
function scalarSubquery<Q extends ValueQuery>(query: Q): SQL<ValueOf<Q> | null> {
  return decodedAsValue(sql<ValueOf<Q> | null>`${query}`, query)
}

export { aggregateSubquery, scalarSubquery }
