import { Column, is, sql } from 'drizzle-orm'

import { aggregate } from '../aggregate/aggregate.ts'
import type {
  AggregateSQL,
  DistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import { isDistinct } from '../distinct/distinct.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { valueDecoder } from '../expression/expression.ts'
import type {
  ElementOf,
  TextColumnType,
  TypedArgument,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * `bytea`, as Drizzle types it: data of a custom column, or `T` of an `SQL<T>`, assignable to `Uint8Array`.
 * Drizzle has no `bytea` column of its own.
 */
type BinaryArgument<E> = unknown extends ElementOf<E>
  ? never
  : [ElementOf<E>] extends [Uint8Array | null]
      ? E
      : never

/** `NULL` when no row is aggregated, or when every aggregated value is `NULL`. */
type BinaryStringAggResult<E> = SQL<ElementOf<E> | null>

/** `NULL` when no row is aggregated, or when every aggregated value is `NULL`. */
type StringAggResult = SQL<string | null>

/** Text, as `string_agg` accepts without a cast. Custom columns are accepted for their `string` data. */
type TextArgument<E> = TypedArgument<
  E,
  TextColumnType,
  string | null,
  string | null
>

/**
 * `string_agg([DISTINCT] expression, delimiter [ORDER BY ...])`,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 *
 * `expression` must be text or `bytea`:
 * - text: cast other types, enums and UUIDs included, with `sql<string>`. A string `delimiter` is sent as a parameter.
 * - `bytea`: a custom column or an `SQL<T>` whose data is a `Uint8Array`, such as a `Buffer`. A `Uint8Array`
 *   `delimiter` is sent as a parameter. The result is decoded as the column decodes its values.
 *
 * @example
 * stringAgg(t.title, ', ') // string_agg("t"."title", $1)
 * stringAgg(distinct(t.title), ', ').orderBy(t.title) // string_agg(distinct "t"."title", $1 order by "t"."title")
 * stringAgg(sql<string>`${t.id}::text`, sql`chr(10)`).orderBy(t.id)
 * // string_agg("t"."id"::text, chr(10) order by "t"."id")
 * stringAgg(t.chunk, Buffer.alloc(0)).orderBy(t.position) // string_agg("t"."chunk", $1 order by "t"."position")
 */
function stringAgg<E extends SQLWrapper>(
  expression: TextArgument<Distinct<E>>,
  delimiter: string | SQLWrapper
): DistinctAggregateSQL<StringAggResult>
function stringAgg<E extends SQLWrapper>(
  expression: TextArgument<E>,
  delimiter: string | SQLWrapper
): AggregateSQL<StringAggResult>
function stringAgg<E extends SQLWrapper>(
  expression: BinaryArgument<Distinct<E>>,
  delimiter: SQLWrapper | Uint8Array
): DistinctAggregateSQL<BinaryStringAggResult<E>>
function stringAgg<E extends SQLWrapper>(
  expression: BinaryArgument<E>,
  delimiter: SQLWrapper | Uint8Array
): AggregateSQL<BinaryStringAggResult<E>>
function stringAgg(
  expression: SQLWrapper,
  delimiter: string | SQLWrapper | Uint8Array
): AggregateSQL<SQL> | DistinctAggregateSQL<SQL> {
  const aggregated = isDistinct(expression) ? expression.expression : expression
  // Concatenated text isn't a value of the column, while bytes keep the column's representation.
  const isBinary = is(aggregated, Column) && aggregated.getSQLType().toLowerCase() === 'bytea'

  return aggregate(
    'string_agg',
    sql`${expression}, ${delimiter}`,
    isBinary
      ? valueDecoder(aggregated)
      : (value) => {
          return value
        }
  )
}

export { stringAgg }
