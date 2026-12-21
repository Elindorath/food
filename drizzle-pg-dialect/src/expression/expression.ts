import { bindIfParam, Column, is, noopDecoder, SQL, sql } from 'drizzle-orm'
import { PgCustomColumn } from 'drizzle-orm/pg-core'

import { parseNumeric } from '../columns/decimal-columns.ts'
import { isDistinct } from '../distinct/distinct.ts'
import type { Distinct } from '../distinct/distinct.ts'
import { JsonNumber, standardJson } from '../parse-json/parse-json.ts'

import type BigNumber from 'bignumber.js'
import type { DriverValueDecoder, GetColumnData, SQLWrapper } from 'drizzle-orm'

type Accepts<E, ColumnType, Data, CustomData> = E extends Distinct<infer Inner>
  ? Accepts<Inner, ColumnType, Data, CustomData>
  : E extends Column
    ? E['_']['columnType'] extends 'PgCustomColumn'
      ? [GetColumnData<E>] extends [CustomData]
          ? true
          : false
      : E['_']['columnType'] extends ColumnType
        ? true
        : false
    : E extends SQL<infer T>
      ? unknown extends T
        ? true
        : [T] extends [Data]
            ? true
            : false
      : true

/** Type of an argument of the type of the first argument `F`: of the expression, or of `F` for a value, which `F` decodes. */
type ArgumentType<F, A> = A extends SQLWrapper
  ? ElementOf<A>
  : NonNullable<ElementOf<F>>

/** Column types of numbers and intervals. */
type ArithmeticColumnType = 'PgInterval' | NumericColumnType

/** Integer and `bit` column types, as bitwise functions accept. */
type BitColumnType =
  | 'PgBigInt53'
  | 'PgBigInt64'
  | 'PgBigSerial53'
  | 'PgBigSerial64'
  | 'PgBinaryVector'
  | 'PgInteger'
  | 'PgSerial'
  | 'PgSmallInt'
  | 'PgSmallSerial'

/** Data of an integer or `bit` SQL expression. */
type BitData = bigint | number | string

/** Data of a custom number column. */
type CustomNumberData = bigint | number | BigNumber

type Decoder<T> = (value: unknown) => T

/** Column data type, `T` of an `SQL<T>`, `unknown` otherwise. */
type ElementOf<E> = E extends Distinct<infer Inner>
  ? ElementOf<Inner>
  : E extends Column
    ? GetColumnData<E>
    : E extends SQL<infer T>
      ? T
      : unknown

/** Whether `E` is, inside `distinct()` or not, a custom column. */
type IsCustomColumn<E> = E extends Distinct<infer Inner>
  ? IsCustomColumn<Inner>
  : E extends Column
    ? E['_']['columnType'] extends 'PgCustomColumn'
      ? true
      : false
    : false

/**
 * Data of a number SQL expression: a `BigNumber` for a decoded `numeric`, a string for a `numeric` or a `bigint` as
 * node-postgres returns them.
 */
type NumberData = bigint | number | string | BigNumber

/** Column types of numbers. */
type NumericColumnType =
  | 'PgBigInt53'
  | 'PgBigInt64'
  | 'PgBigSerial53'
  | 'PgBigSerial64'
  | 'PgDoublePrecision'
  | 'PgInteger'
  | 'PgNumeric'
  | 'PgNumericBigInt'
  | 'PgNumericNumber'
  | 'PgReal'
  | 'PgSerial'
  | 'PgSmallInt'
  | 'PgSmallSerial'

/**
 * `A`, or `never` to reject it when it is, against the first argument `F`:
 * - an expression inside `distinct()`, or whose type is known and isn't one of `F`,
 * - a value that isn't one of `F`, `null` included. Arrays given as literals are readonly tuples.
 */
type SameTypeArgument<F, A> = A extends SQLWrapper
  ? A extends Distinct
    ? never
    : unknown extends ElementOf<A>
      ? A
      : [ElementOf<A>] extends [ElementOf<F> | null]
          ? A
          : never
  : A extends Readonly<NonNullable<ElementOf<F>>>
    ? A
    : never

/** Arguments that follow `F` and must have its type. */
type SameTypeArguments<F, R extends unknown[]> = {
  [K in keyof R]: SameTypeArgument<F, R[K]>
}

/** Column types PostgreSQL implicitly casts to `text`. */
type TextColumnType = 'PgChar' | 'PgText' | 'PgVarchar'

/** String, sent as a parameter, or text expression outside `distinct()`, custom columns included for their `string` data. */
type TextValue<T> = T extends string
  ? T
  : T extends Distinct
    ? never
    : TypedArgument<T, TextColumnType, string | null, string | null>

/**
 * `E`, or `never` to reject it when it is, inside `distinct()` or not:
 * - a column whose type isn't one of `ColumnType`,
 * - a custom column whose data isn't assignable to `CustomData`,
 * - an `SQL<T>` whose `T` is known and not assignable to `Data`.
 */
type TypedArgument<
  E,
  ColumnType extends string,
  Data,
  CustomData = never
> = Accepts<E, ColumnType, Data, CustomData> extends true ? E : never

/** The decoder `mapWith()` gave `expression`: Drizzle reads it to decode selected SQL expressions, but doesn't type it. */
function decoderOf(expression: SQL): DriverValueDecoder<unknown, unknown> | undefined {
  if (!('decoder' in expression)) {
    return undefined
  }

  const { decoder } = expression

  return isDriverValueDecoder(decoder) ? decoder : undefined
}

/** The decoder of `expression`: its column, or the one an SQL expression got from `mapWith()`. */
function driverDecoderOf(expression: SQLWrapper): DriverValueDecoder<unknown, unknown> | undefined {
  if (is(expression, Column)) {
    return expression
  }

  return is(expression, SQL) ? decoderOf(expression) : undefined
}

function isCustomColumn(expression: SQLWrapper): boolean {
  return is(
    isDistinct(expression) ? expression.expression : expression,
    PgCustomColumn
  )
}

function isDriverValueDecoder(value: unknown): value is DriverValueDecoder<unknown, unknown> {
  return (
    typeof value === 'object'
    && value !== null
    && 'mapFromDriverValue' in value
    && typeof value.mapFromDriverValue === 'function'
  )
}

/**
 * {@link valueDecoder} for values parsed by `parseJson`. Values of JSON columns, and of SQL expressions without a
 * decoder, are JSON as `JSON.parse` returns it. Other decoders read the digits of a {@link JsonNumber}.
 */
function jsonValueDecoder(expression: SQLWrapper): Decoder<unknown> {
  const inner = isDistinct(expression) ? expression.expression : expression

  if (
    (is(inner, Column) && inner.dataType === 'json')
    || (is(inner, SQL) && decoderOf(inner) === noopDecoder)
  ) {
    return standardJson
  }

  const decode = valueDecoder(inner)

  return (value) => {
    return decode(value instanceof JsonNumber ? value.source : value)
  }
}

/** Decodes a `numeric` to a `BigNumber`, as a number when node-postgres parsed it from a floating-point type. */
const numericDecoder: Decoder<BigNumber | null> = (value) => {
  if (value === null) {
    return null
  }

  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new TypeError(`Expected a PostgreSQL number, got ${typeof value}`)
  }

  return parseNumeric(value)
}

/**
 * `first, ...rest`, separated by commas. Values of `rest` are sent as parameters, encoded as the column of `first`
 * encodes them: PostgreSQL gives them its type.
 */
function sameTypeArguments(
  first: SQLWrapper,
  rest: readonly unknown[]
): SQL {
  return sql.join(
    [first, ...rest.map((argument) => {
      return bindIfParam(argument, first)
    })],
    sql.raw(', ')
  )
}

/** Decoder of a value node-postgres leaves as text, having no parser for its type. */
function textDecoder<T>(parse: (text: string) => T): Decoder<T> {
  return (value) => {
    if (typeof value !== 'string') {
      throw new TypeError(`Expected the text of a PostgreSQL value, got ${typeof value}`)
    }

    return parse(value)
  }
}

/**
 * Decodes non-null values as `expression`, inside `distinct()` or not, decodes them:
 * with its column, or with the decoder an SQL expression got from `mapWith()`.
 */
function valueDecoder(expression: SQLWrapper): Decoder<unknown> {
  const decoder = driverDecoderOf(isDistinct(expression) ? expression.expression : expression)

  const decode = (value: unknown): unknown => {
    return decoder === undefined ? value : decoder.mapFromDriverValue(value)
  }

  return (value) => {
    return value === null ? null : decode(value)
  }
}

declare const sqlTypeBrand: unique symbol

/** PostgreSQL type of the expression `Source`, registered by {@link withSqlTypeOf}. */
type SqlTypeOf<Source> = { readonly sameAs: Source; }

/**
 * SQL expression whose PostgreSQL type, `SqlType`, is registered: helpers whose SQL or result depend on the type of
 * an operand read it with {@link sqlTypeOf}, as a type isn't known at runtime otherwise.
 */
type TypedSQL<
  T,
  SqlType extends string | SqlTypeOf<unknown>
> = SQL<T> & {
  readonly [sqlTypeBrand]: SqlType;
}

const sqlTypes = new WeakMap<SQLWrapper, string | SQLWrapper>()

/**
 * PostgreSQL type registered for `expression` by {@link withSqlType}, or the expression whose type
 * {@link withSqlTypeOf} registered as its own.
 */
function sqlTypeOf(
  expression: SQLWrapper
): string | SQLWrapper | undefined {
  return sqlTypes.get(expression)
}

/** `expression`, with `sqlType` registered as its PostgreSQL type. */
function withSqlType<T, SqlType extends string>(
  expression: SQL<T>,
  sqlType: SqlType
): TypedSQL<T, SqlType> {
  sqlTypes.set(expression, sqlType)

  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The brand stands for the type registered above.
  return expression as TypedSQL<T, SqlType>
}

/** `expression`, with the PostgreSQL type of `source` registered as its own. */
function withSqlTypeOf<T, Source extends SQLWrapper>(
  expression: SQL<T>,
  source: Source
): TypedSQL<T, SqlTypeOf<Source>> {
  sqlTypes.set(expression, source)

  // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The brand stands for the type registered above.
  return expression as TypedSQL<T, SqlTypeOf<Source>>
}

export {
  isCustomColumn,
  jsonValueDecoder,
  numericDecoder,
  sameTypeArguments,
  sqlTypeOf,
  textDecoder,
  valueDecoder,
  withSqlType,
  withSqlTypeOf,
}
export type {
  ArgumentType,
  ArithmeticColumnType,
  BitColumnType,
  BitData,
  CustomNumberData,
  Decoder,
  ElementOf,
  IsCustomColumn,
  NumberData,
  NumericColumnType,
  SameTypeArgument,
  SameTypeArguments,
  SqlTypeOf,
  TextColumnType,
  TextValue,
  TypedArgument,
  TypedSQL,
}
