import { sql } from 'drizzle-orm'

import { aggregate } from '../aggregate/aggregate.ts'
import type {
  AggregateSQL,
  DistinctAggregateSQL,
} from '../aggregate/aggregate.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { jsonValueDecoder } from '../expression/expression.ts'
import type { ElementOf } from '../expression/expression.ts'
import { jsonObject } from '../parse-json/parse-json.ts'

import type { Column, SQL, SQLWrapper } from 'drizzle-orm'

type IsScalar<E> = E extends Column
  ? E['_']['columnType'] extends 'PgArray' | 'PgJson' | 'PgJsonb'
    ? false
    : true
  : E extends SQL<infer T>
    ? unknown extends T
      ? true
      : [T] extends [ScalarData]
          ? true
          : false
    : true

type JsonObject<T> = { [key: string]: T; }

/** `NULL` when no row is aggregated. */
type JsonObjectAggResult<V> = SQL<JsonObject<ElementOf<V>> | null>

/** Scalar, as PostgreSQL requires for keys. */
type KeyArgument<K> = K extends Distinct ? never : IsScalar<K> extends true ? K : never

type ScalarData = bigint | boolean | number | string | Date | null

type ValueArgument<V> = V extends Distinct ? never : V

/**
 * `jsonb_object_agg(key, value [ORDER BY ...])`, as {@link jsonObjectAgg} with `jsonb`.
 *
 * A repeated key keeps the last value in `ORDER BY` order, but keys come out in `jsonb` order, shorter keys
 * first, whatever the `ORDER BY`.
 *
 * @example
 * jsonbObjectAgg(t.code, t.label) // jsonb_object_agg("t"."code", "t"."label")
 */
function jsonbObjectAgg<K extends SQLWrapper, V extends SQLWrapper>(
  key: KeyArgument<K>,
  value: ValueArgument<V>
): AggregateSQL<JsonObjectAggResult<V>>
function jsonbObjectAgg(
  key: SQLWrapper,
  value: SQLWrapper
): AggregateSQL<SQL> | DistinctAggregateSQL<SQL> {
  return objectAggregate('jsonb_object_agg', key, value)
}

/**
 * `json_object_agg(key, value [ORDER BY ...])`,
 * followed by optional `FILTER (WHERE ...)` and `OVER ...` clauses.
 *
 * Keys are converted to text, and PostgreSQL rejects a `NULL` key.
 * A repeated key keeps the last value in `ORDER BY` order.
 * Values are decoded from their JSON representation: a number a JavaScript `number` can't hold exactly,
 * such as a `numeric` or a `bigint`, reaches its decoder as its text.
 *
 * @example
 * jsonObjectAgg(t.code, t.label) // json_object_agg("t"."code", "t"."label")
 * jsonObjectAgg(t.code, t.label).orderBy(t.position).filter(isNull(t.deletedAt))
 * // json_object_agg("t"."code", "t"."label" order by "t"."position") filter (where "t"."deleted_at" is null)
 */
function jsonObjectAgg<K extends SQLWrapper, V extends SQLWrapper>(
  key: KeyArgument<K>,
  value: ValueArgument<V>
): AggregateSQL<JsonObjectAggResult<V>>
function jsonObjectAgg(
  key: SQLWrapper,
  value: SQLWrapper
): AggregateSQL<SQL> | DistinctAggregateSQL<SQL> {
  return objectAggregate('json_object_agg', key, value)
}

function objectAggregate(
  functionName: 'json_object_agg' | 'jsonb_object_agg',
  key: SQLWrapper,
  value: SQLWrapper
): AggregateSQL<SQL> | DistinctAggregateSQL<SQL> {
  return aggregate(functionName, sql`${key}, ${value}`, objectDecoder(value))
}

function objectDecoder(
  value: SQLWrapper
): (object: unknown) => JsonObject<unknown> | null {
  const decodeValue = jsonValueDecoder(value)

  return (object) => {
    if (object === null) {
      return null
    }

    const entries = Object.entries(jsonObject(object))

    return Object.fromEntries(
      entries.map(([key, element]) => {
        return [key, decodeValue(element)]
      })
    )
  }
}

export { jsonbObjectAgg, jsonObjectAgg }
