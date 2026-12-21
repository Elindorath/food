import { Column, is, sql } from 'drizzle-orm'
import { PgNumericBigInt } from 'drizzle-orm/pg-core'

import { columnKind } from '../arithmetic/numeric-kind.ts'
import type { ColumnKindOf } from '../arithmetic/numeric-kind.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { numericDecoder, valueDecoder } from '../expression/expression.ts'
import type {
  ElementOf,
  NumberData,
  NumericColumnType,
  TypedArgument,
} from '../expression/expression.ts'

import type BigNumber from 'bignumber.js'
import type { SQL, SQLWrapper } from 'drizzle-orm'

type NullOf<E> = Extract<ElementOf<E>, null>

/**
 * Number of one of `ColumnType`, as rounding functions accept.
 * Custom columns are accepted for their `BigNumber` data, as `decimal()` declares, as a `numeric`: PostgreSQL picks
 * the function from the SQL type of others, which is unknown.
 */
type RoundingArgument<
  E,
  ColumnType extends string = NumericColumnType
> = E extends Distinct
  ? never
  : TypedArgument<E, ColumnType, NumberData | null, BigNumber | null>

/** `numeric` keeps the type of its column, other numbers become `double precision`. */
type RoundingResult<E> = E extends Column
  ? [ColumnKindOf<E>] extends ['numeric']
      ? ElementOf<E>
      : number | NullOf<E>
  : ElementOf<E>

/** Number column types a `(numeric, integer)` function accepts: `numeric` and integers, implicitly cast to `numeric`. */
type ScalableColumnType = Exclude<
  NumericColumnType,
  'PgDoublePrecision' | 'PgReal'
>

/** `numeric`, with the type of its column for `numeric` columns whose values hold decimals, a `BigNumber` otherwise. */
type ScaledRoundingResult<E> = E extends Column
  ? [ColumnKindOf<E>] extends ['numeric']
      ? E['_']['columnType'] extends 'PgNumericBigInt'
        ? BigNumber | NullOf<E>
        : ElementOf<E>
      : BigNumber | NullOf<E>
  : BigNumber | NullOf<E>

/**
 * `functionName(expression)`, for a function with a `numeric` and a `double precision` version:
 * `numeric` values and SQL expressions keep their type and decoding, and other numbers become `double precision`.
 */
function rounding(functionName: string, expression: SQLWrapper): SQL {
  const call = sql`${sql.raw(functionName)}(${expression})`
  const isTypeKept = columnKind(expression) === 'numeric' || !is(expression, Column)

  return isTypeKept ? call.mapWith(valueDecoder(expression)) : call
}

/**
 * `functionName(expression, scale)`, for a `(numeric, integer)` function returning `numeric`.
 * `numeric` columns decode it as their values, except in `bigint` mode, whose values can't hold the decimals of a
 * positive scale. Other results are decoded to a `BigNumber`.
 */
function scaledRounding(
  functionName: string,
  expression: SQLWrapper,
  scale: number | SQLWrapper
): SQL {
  const call = sql`${sql.raw(functionName)}(${expression}, ${scale})`

  return (columnKind(expression) === 'numeric'
    && !is(expression, PgNumericBigInt))
    ? call.mapWith(valueDecoder(expression))
    : call.mapWith(numericDecoder)
}

export { rounding, scaledRounding }
export type { RoundingArgument, RoundingResult, ScalableColumnType, ScaledRoundingResult }
