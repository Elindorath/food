import { Column, entityKind, is, SQL, sql } from 'drizzle-orm'

import { isDistinct } from '../distinct/distinct.ts'
import type { Distinct } from '../distinct/distinct.ts'
import {
  isCustomColumn,
  numericDecoder,
  valueDecoder,
  withSqlTypeOf,
} from '../expression/expression.ts'
import type {
  ArithmeticColumnType,
  Decoder,
  ElementOf,
  IsCustomColumn,
  NumberData,
  TypedArgument,
} from '../expression/expression.ts'
import { createOver } from '../window/window.ts'
import type { Over } from '../window/window.ts'

import type BigNumber from 'bignumber.js'
import type { SQLWrapper } from 'drizzle-orm'

/**
 * Number or interval, as `avg` and `sum` accept.
 * Custom columns are accepted for their `Temporal.Duration` data, as `interval`, and for their `BigNumber` data, as
 * `numeric`.
 */
type ArithmeticArgument<E> = TypedArgument<
  E,
  ArithmeticColumnType,
  NumberData | null,
  BigNumber | Temporal.Duration | null
>

declare const aggregateBrand: unique symbol

/** Aggregate call without `OVER`: it returns one row per group, one row without `GROUP BY`. */
type Aggregate = { readonly [aggregateBrand]: true; }

type AggregateParts<T> = {
  argumentList: SQL;
  decoder: Decoder<T>;
  functionName: SQL;
  condition?: SQLWrapper | undefined;
  orderBy?: SQL;

  /** Expression whose PostgreSQL type the result has, registered as its own. */
  sqlTypeSource?: SQLWrapper | undefined;
}

type AggregateSQL<R> = OrderBy<OrderedAggregateSQL<R>>
  & UnorderedAggregateSQL<R>

/** `NULL` when no row is aggregated, or when every aggregated value is `NULL`. */
type ArithmeticResult<E> = SQL<
  | (IsCustomColumn<E> extends true
    ? ElementOf<E>
    : IsIntervalColumn<E> extends true
      ? string
      : BigNumber)
    | null
>

type ArrayDecoding = {

  /** Decoder of the elements of the aggregated `expression`. */
  elementDecoder: (expression: SQLWrapper) => Decoder<unknown>;

  /** Parses the array when the driver delivers it as text. */
  parse: (text: string) => unknown[];
}

/** `orderBy()` expressions must appear in the aggregated expression. */
type DistinctAggregateSQL<R> = OrderBy<OrderedAggregateSQL<R>>
  & UnorderedDistinctAggregateSQL<R>

type Filter<R> = {

  /** `FILTER (WHERE condition)`. `undefined`, as returned by an empty `and()`, adds no filter. */
  filter: (condition: SQLWrapper | undefined) => R;
}

type FilteredAggregateSQL<R> = Aggregate & R & { over: Over<R>; }

/** Whether `E` is, inside `distinct()` or not, an `interval` column other than a custom one. */
type IsIntervalColumn<E> = E extends Distinct<infer Inner>
  ? IsIntervalColumn<Inner>
  : E extends Column
    ? E['_']['columnType'] extends 'PgInterval'
      ? true
      : false
    : false

type OrderBy<R> = {

  /** `ORDER BY` inside the aggregate call, setting the order of the array elements. */
  orderBy: (...expressions: [SQLWrapper, ...SQLWrapper[]]) => R;
}

/** No `over()`: PostgreSQL doesn't implement aggregate `ORDER BY` for window functions. */
type OrderedAggregateSQL<R> = Aggregate & Filter<Aggregate & R> & R

/** For aggregates whose result doesn't depend on the order of the rows: no `orderBy()`. */
type UnorderedAggregateSQL<R> = Filter<FilteredAggregateSQL<R>>
  & FilteredAggregateSQL<R>

/** No `over()`: PostgreSQL doesn't implement `DISTINCT` for window functions. */
type UnorderedDistinctAggregateSQL<R> = Aggregate & Filter<Aggregate & R> & R

/** Every method returns a new instance. The exported types only expose what can follow in SQL. */
class AggregateExpression<T> extends SQL<T> {

  public static override readonly [entityKind]: string = 'AggregateExpression'

  private readonly parts: AggregateParts<T>

  public declare readonly [aggregateBrand]: true

  public readonly over: Over<SQL<T>> = createOver((over) => {
    return this.withSqlType(sql`${this} ${over}`.mapWith(this.parts.decoder))
  })

  public constructor(parts: AggregateParts<T>) {
    super([aggregateSql(parts)])
    this.parts = parts
    this.mapWith(parts.decoder)
    this.withSqlType(this)
  }

  private withSqlType<R>(expression: SQL<R>): SQL<R> {
    return this.parts.sqlTypeSource === undefined
      ? expression
      : withSqlTypeOf(expression, this.parts.sqlTypeSource)
  }

  public filter(condition: SQLWrapper | undefined): AggregateExpression<T> {
    return new AggregateExpression({ ...this.parts, condition })
  }

  public orderBy(...expressions: SQLWrapper[]): AggregateExpression<T> {
    return new AggregateExpression({
      ...this.parts,
      orderBy: sql.join(expressions, sql.raw(', ')),
    })
  }

}

/**
 * `functionName([DISTINCT] arguments [ORDER BY ...])`, followed by optional `FILTER (WHERE ...)` and `OVER ...`
 * clauses. `argumentList` starts with the aggregated expression, wrapped in `distinct()` for `DISTINCT`.
 */
function aggregate<T>(
  functionName: string,
  argumentList: SQLWrapper,
  decoder: Decoder<T>
): AggregateSQL<SQL<T>> | DistinctAggregateSQL<SQL<T>> {
  return new AggregateExpression({
    functionName: sql.raw(functionName),
    argumentList: sql`${argumentList}`,
    decoder,
  })
}

function aggregateSql({
  functionName,
  argumentList,
  condition,
  orderBy,
}: AggregateParts<unknown>): SQL {
  const call = orderBy === undefined
    ? sql`${functionName}(${argumentList})`
    : sql`${functionName}(${argumentList} order by ${orderBy})`

  return condition === undefined
    ? call
    : sql`${call} filter (where ${condition})`
}

/**
 * Decodes the result of a custom column as the column does, an interval of another column to the string
 * node-postgres returns, and a number to a `BigNumber`.
 */
function arithmeticDecoder(expression: SQLWrapper): Decoder<unknown> {
  const inner = isDistinct(expression) ? expression.expression : expression

  if (isCustomColumn(expression)) {
    return valueDecoder(expression)
  }

  return (is(inner, Column) && inner.columnType === 'PgInterval')
    ? (value) => {
        return value
      }
    : numericDecoder
}

/** {@link aggregate} returning an array of the aggregated values. */
function arrayAggregate(
  functionName: string,
  expression: SQLWrapper,
  decoding: ArrayDecoding
):
  | AggregateSQL<SQL<unknown[] | null>>
  | DistinctAggregateSQL<SQL<unknown[] | null>> {
  return aggregate(
    functionName,
    expression,
    arrayDecoder(
      isDistinct(expression) ? expression.expression : expression,
      decoding
    )
  )
}

function arrayDecoder(
  expression: SQLWrapper,
  { elementDecoder, parse }: ArrayDecoding
): Decoder<unknown[] | null> {
  const decodeElement = elementDecoder(expression)

  return (value) => {
    if (value === null) {
      return null
    }

    const elements: unknown = typeof value === 'string' ? parse(value) : value

    if (!Array.isArray(elements)) {
      throw new TypeError('Expected the elements of a PostgreSQL array')
    }

    return elements.map((element) => {
      return decodeElement(element)
    })
  }
}

/**
 * {@link aggregate} returning a value of the aggregated expression, decoded as its column decodes it, with the
 * PostgreSQL type of the expression registered as its own.
 */
function valueAggregate(
  functionName: string,
  expression: SQLWrapper
): AggregateSQL<SQL> | DistinctAggregateSQL<SQL> {
  return new AggregateExpression({
    functionName: sql.raw(functionName),
    argumentList: sql`${expression}`,
    decoder: valueDecoder(expression),
    sqlTypeSource: isDistinct(expression) ? expression.expression : expression,
  })
}

export { aggregate, arithmeticDecoder, arrayAggregate, valueAggregate }
export type { Aggregate, AggregateSQL, ArithmeticArgument, ArithmeticResult, ArrayDecoding, DistinctAggregateSQL, UnorderedAggregateSQL, UnorderedDistinctAggregateSQL }
