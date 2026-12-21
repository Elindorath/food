import { bindIfParam, Column, is, isSQLWrapper, sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import {
  numericDecoder,
  valueDecoder,
  withSqlType,
} from '../expression/expression.ts'
import type {
  CustomNumberData,
  Decoder,
  ElementOf,
  NumberData,
  NumericColumnType,
  TypedArgument,
  TypedSQL,
} from '../expression/expression.ts'

import { columnKind } from './numeric-kind.ts'
import {
  isTemporalKind,
  operandKind,
  temporalOperation,
} from './temporal.ts'

import type BigNumber from 'bignumber.js'
import type { SQL, SQLChunk, SQLWrapper } from 'drizzle-orm'

import type { ColumnKindOf, NumericKind } from './numeric-kind.ts'
import type {
  IntervalOperand,
  TemporalOperand,
  TemporalPartner,
  TemporalResult,
} from './temporal.ts'

/** `NULL` when an operand is. */
type ArithmeticResult<A, B> = SQL<NullOf<A> | NullOf<B> | ResultData<A, B>>

/** Type of the result of two number types, as PostgreSQL resolves operators. */
type CombinedKind<A extends NumericKind, B extends NumericKind> = [
  A,
  B
] extends ['float4', 'float4']
  ? 'float4'
  : [Extract<A | B, 'float4' | 'float8'>] extends [never]
      ? 'numeric' extends A | B
        ? 'numeric'
        : 'int8' extends A | B
          ? 'int8'
          : 'int4' extends A | B
            ? 'int4'
            : 'int2'
      : 'float8'

/** Data of the first operand that is a column of `Kind` decoding its values, `never` when none. */
type DecodedData<Operands extends unknown[], Kind> = Operands extends [
  infer Head,
  ...infer Tail
]
  ? Head extends Column
    ? OperandKind<Head> extends Kind
      ? Head['_']['columnType'] extends 'PgNumericBigInt'
        ? DecodedData<Tail, Kind>
        : NonNullable<ElementOf<Head>>
      : DecodedData<Tail, Kind>
    : DecodedData<Tail, Kind>
  : never

/** Type of the values of `Kind` no column decodes: node-postgres returns a `bigint` as a string. */
type DriverData<Kind> = Kind extends 'int8'
  ? string
  : Kind extends 'numeric'
    ? BigNumber
    : number

type FirstValue<A, B> = A extends SQLWrapper
  ? never
  : A extends ValueFor<B>
    ? A
    : never

/** Number column types of the `%` operator, which has no floating-point version. */
type ModuloColumnType = Exclude<
  NumericColumnType,
  'PgDoublePrecision' | 'PgReal'
>

type NullOf<O> = O extends SQLWrapper ? Extract<ElementOf<O>, null> : never

/**
 * Number expression of one of `ColumnType`, outside `distinct()`. Custom columns are accepted for their `BigNumber`
 * data, as `numeric`: the SQL type of others is unknown.
 */
type Operand<O, ColumnType extends string> = O extends Distinct
  ? never
  : TypedArgument<O, ColumnType, NumberData | null, BigNumber | null>

/** Kind of a number column, `expression` for another SQL expression, `value` for a value. */
type OperandKind<O> = O extends Column
  ? ColumnKindOf<O>
  : O extends SQLWrapper
    ? 'expression'
    : 'value'

type OperandValue = bigint | number | string

type ResultData<A, B> = OperandKind<A> extends 'expression'
  ? NonNullable<ElementOf<A>>
  : OperandKind<A> extends 'value'
    ? OperandKind<B> extends 'expression'
      ? NonNullable<ElementOf<B>>
      : DecodedData<[B], ResultKind<A, B>> extends infer Data
        ? [Data] extends [never]
            ? DriverData<ResultKind<A, B>>
            : Data
        : never
    : DecodedData<[A, B], ResultKind<A, B>> extends infer Data
      ? [Data] extends [never]
          ? DriverData<ResultKind<A, B>>
          : Data
      : never

/** Kind of the result of columns `A` and `B`, a value or an expression taking the kind of the other operand. */
type ResultKind<A, B> = OperandKind<A> extends NumericKind
  ? OperandKind<B> extends NumericKind
    ? CombinedKind<OperandKind<A>, OperandKind<B>>
    : OperandKind<A>
  : OperandKind<B>

type SecondOperand<A, B, ColumnType extends string> = B extends SQLWrapper
  ? Operand<B, ColumnType>
  : B extends ValueFor<A>
    ? B
    : never

/** Values PostgreSQL gives the type of `O`, the other operand. */
type ValueFor<O> = unknown extends ElementOf<O> ? OperandValue : NonNullable<ElementOf<O>>

function isExpression(operand: unknown): operand is SQLWrapper {
  return isSQLWrapper(operand) && !is(operand, Column)
}

const kindPrecedence: readonly NumericKind[] = [
  'float8',
  'float4',
  'numeric',
  'int8',
  'int4',
  'int2',
]

type ArithmeticOperator = '%' | '*' | '+' | '-' | '/'

/** Number, custom columns included for their `number`, `bigint` or `BigNumber` data. */
type NegatedOperand<E> = E extends Distinct
  ? never
  : TypedArgument<
    E,
    NumericColumnType,
    NumberData | null,
    CustomNumberData | null
  >

/**
 * `(left + right)`.
 *
 * Operands are number expressions or values, one of them at least an expression. A custom column is accepted for its
 * `BigNumber` data, as `decimal()` declares, as a `numeric`. A value is sent as a parameter, encoded as the column of
 * the other operand encodes it: PostgreSQL gives it its type.
 * The result has the type PostgreSQL resolves: the widest integer, `numeric` with a `numeric`, `double precision`
 * with a floating-point number, `real` between two `real`. Values are decoded as the operand column of that type
 * decodes them, `numeric` in `bigint` mode excepted, or as the first operand when it is another SQL expression,
 * whose type is assumed to be the one of the other operand. A `numeric` no column decodes is decoded to a `BigNumber`.
 * An integer result out of its range raises an error.
 *
 * Dates and times add up as PostgreSQL defines it: a `timestamp` or a `time` and an `interval` give a value of the
 * same type, decoded as that operand; a `date` and an `interval` give a `timestamp`, decoded to a
 * `Temporal.PlainDateTime`; a `date` and an integer number of days give a `date`; two intervals give an `interval`.
 * Their operands are columns, values, or expressions whose PostgreSQL type is registered, such as `now()`. A value is
 * sent as a parameter, cast to its type: a `Temporal.Duration` is an `interval`, a number an `integer`.
 * An `interval` is decoded as its interval operand, to a `Temporal.Duration` without one.
 *
 * @example
 * add(t.price, t.fee) // ("t"."price" + "t"."fee")
 * add(t.servings, 2) // ("t"."servings" + $1)
 * add(t.startsAt, Temporal.Duration.from({ hours: 1 })) // ("t"."starts_at" + $1::interval)
 */
function add<A extends SQLWrapper, B>(
  left: Operand<A, NumericColumnType>,
  right: SecondOperand<A, B, NumericColumnType>
): ArithmeticResult<A, B>
function add<A, B extends SQLWrapper>(
  left: FirstValue<A, B>,
  right: Operand<B, NumericColumnType>
): ArithmeticResult<A, B>
function add<A, B>(
  left: TemporalOperand<A>,
  right: TemporalPartner<'+', A, B>
): TemporalResult<'+', A, B>
function add(
  left: unknown,
  right: unknown
): SQL {
  return binaryOperation('+', left, right)
}


function binaryOperation(
  operator: ArithmeticOperator,
  left: unknown,
  right: unknown
): SQL {
  const leftKind = operandKind(left)
  const rightKind = operandKind(right)
  const hasTemporalOperand = isTemporalKind(leftKind) || isTemporalKind(rightKind)

  if (
    operator !== '%'
    && leftKind !== undefined
    && rightKind !== undefined
    && hasTemporalOperand
  ) {
    return temporalOperation(operator, [left, right], [leftKind, rightKind])
  }

  const operation = sql`(${operandChunk(left, right)} ${sql.raw(operator)} ${operandChunk(right, left)})`
  const decoder = resultDecoder(left, right)

  return decoder === undefined ? operation : operation.mapWith(decoder)
}

function combinedKind(left: NumericKind, right: NumericKind): NumericKind {
  if (left === 'float4' && right === 'float4') {
    return 'float4'
  }

  const widest = kindPrecedence.find((kind) => {
    return kind === left || kind === right
  }) ?? left

  return widest === 'float4' ? 'float8' : widest
}

/**
 * `(left / right)`, with operands and result as {@link add} takes and types them.
 *
 * Between two integers, the division is an integer one, truncating toward zero: `7 / 2` is `3`, `-7 / 2` is `-3`.
 * For an exact quotient, one operand must be `numeric` or a floating-point number, such as a `numeric` column or
 * ``sql`${t.total}::numeric` ``.
 * A division by zero raises an error.
 * An `interval` divided by a number gives an `interval`, a number value being sent as a `double precision` parameter,
 * a `BigNumber` as a `numeric` one.
 *
 * @example
 * divide(t.total, t.count) // ("t"."total" / "t"."count")
 * divide(t.duration, 2) // ("t"."duration" / $1::double precision)
 */
function divide<A extends SQLWrapper, B>(
  left: Operand<A, NumericColumnType>,
  right: SecondOperand<A, B, NumericColumnType>
): ArithmeticResult<A, B>
function divide<A, B extends SQLWrapper>(
  left: FirstValue<A, B>,
  right: Operand<B, NumericColumnType>
): ArithmeticResult<A, B>
function divide<A, B>(
  left: TemporalOperand<A>,
  right: TemporalPartner<'/', A, B>
): TemporalResult<'/', A, B>
function divide(
  left: unknown,
  right: unknown
): SQL {
  return binaryOperation('/', left, right)
}

/**
 * `(left % right)`, the remainder of the integer division, of the sign of `left`: `-7 % 2` is `-1`.
 * Operands and result are as {@link add} takes and types them, floating-point numbers excepted: PostgreSQL has no
 * `%` for them. A division by zero raises an error.
 *
 * @example
 * modulo(t.position, 2) // ("t"."position" % $1)
 */
function modulo<A extends SQLWrapper, B>(
  left: Operand<A, ModuloColumnType>,
  right: SecondOperand<A, B, ModuloColumnType>
): ArithmeticResult<A, B>
function modulo<A, B extends SQLWrapper>(
  left: FirstValue<A, B>,
  right: Operand<B, ModuloColumnType>
): ArithmeticResult<A, B>
function modulo(
  left: unknown,
  right: unknown
): SQL {
  return binaryOperation('%', left, right)
}

/**
 * `(left * right)`, with operands and result as {@link add} takes and types them.
 * An `interval` and a number give an `interval`, a number value being sent as a `double precision` parameter, a
 * `BigNumber` as a `numeric` one.
 *
 * @example
 * multiply(t.quantity, t.unitPrice) // ("t"."quantity" * "t"."unit_price")
 * multiply(t.duration, 2) // ("t"."duration" * $1::double precision)
 */
function multiply<A extends SQLWrapper, B>(
  left: Operand<A, NumericColumnType>,
  right: SecondOperand<A, B, NumericColumnType>
): ArithmeticResult<A, B>
function multiply<A, B extends SQLWrapper>(
  left: FirstValue<A, B>,
  right: Operand<B, NumericColumnType>
): ArithmeticResult<A, B>
function multiply<A, B>(
  left: TemporalOperand<A>,
  right: TemporalPartner<'*', A, B>
): TemporalResult<'*', A, B>
function multiply(
  left: unknown,
  right: unknown
): SQL {
  return binaryOperation('*', left, right)
}

/**
 * `(-expression)`, of the type of `expression`, a number or an `interval`, decoded as `expression` decodes its values.
 * The negation of the smallest integer of its type is out of its range, and raises an error.
 *
 * @example
 * negate(t.balance) // (-"t"."balance")
 */
function negate<E extends SQLWrapper>(
  expression: NegatedOperand<E>
): SQL<ElementOf<E>>
function negate<E extends SQLWrapper>(
  expression: IntervalOperand<E>
): TypedSQL<ElementOf<E>, 'interval'>
function negate(expression: SQLWrapper): SQL {
  const negation = sql`(-${expression})`.mapWith(valueDecoder(expression))

  return operandKind(expression) === 'interval'
    ? withSqlType(negation, 'interval')
    : negation
}

/** `operand`, or a value sent as a parameter, encoded as the column of `other` encodes it. */
function operandChunk(
  operand: unknown,
  other: unknown
): SQLChunk {
  if (isSQLWrapper(operand)) {
    return operand
  }

  return isSQLWrapper(other) ? bindIfParam(operand, other) : sql.param(operand)
}

/** Decoder of the result, as {@link ResultData} types it: `undefined` keeps the value node-postgres returns. */
function resultDecoder(
  left: unknown,
  right: unknown
): Decoder<unknown> | undefined {
  if (isExpression(left)) {
    return valueDecoder(left)
  }

  if (!isSQLWrapper(left) && isExpression(right)) {
    return valueDecoder(right)
  }

  const kind = resultKind(left, right)
  // A `bigint` can't hold the decimals of a `numeric` result.
  const decodingColumn = [left, right].find(
    (operand): operand is Column => {
      return columnKind(operand) === kind
        && is(operand, Column)
        && operand.columnType !== 'PgNumericBigInt'
    }
  )

  if (decodingColumn !== undefined) {
    return valueDecoder(decodingColumn)
  }

  return kind === 'numeric' ? numericDecoder : undefined
}

/** Kind of the result of `left` and `right`, from their number columns: `undefined` without any. */
function resultKind(left: unknown, right: unknown): NumericKind | undefined {
  const leftKind = columnKind(left)
  const rightKind = columnKind(right)

  return (leftKind === undefined || rightKind === undefined)
    ? (leftKind ?? rightKind)
    : combinedKind(leftKind, rightKind)
}

/**
 * `(left - right)`, with operands and result as {@link add} takes and types them.
 *
 * Two `timestamp` or two `time` give the `interval` between them, two `date` the integer number of days between them.
 *
 * @example
 * subtract(t.total, t.discount) // ("t"."total" - "t"."discount")
 * subtract(100, t.progress) // ($1 - "t"."progress")
 * subtract(now(), t.createdAt) // (now() - "t"."created_at"), an interval
 */
function subtract<A extends SQLWrapper, B>(
  left: Operand<A, NumericColumnType>,
  right: SecondOperand<A, B, NumericColumnType>
): ArithmeticResult<A, B>
function subtract<A, B extends SQLWrapper>(
  left: FirstValue<A, B>,
  right: Operand<B, NumericColumnType>
): ArithmeticResult<A, B>
function subtract<A, B>(
  left: TemporalOperand<A>,
  right: TemporalPartner<'-', A, B>
): TemporalResult<'-', A, B>
function subtract(
  left: unknown,
  right: unknown
): SQL {
  return binaryOperation('-', left, right)
}

export { add, divide, modulo, multiply, negate, subtract }
