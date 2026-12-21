import { Column, is, isSQLWrapper, sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import {
  sqlTypeOf,
  valueDecoder,
  withSqlType,
} from '../expression/expression.ts'
import type {
  Decoder,
  ElementOf,
  NumberData,
  SqlTypeOf,
  TypedSQL,
} from '../expression/expression.ts'

import { columnKind } from './numeric-kind.ts'
import {
  intervalDecoder,
  plainDateTimeDecoder,
  temporalValue,
  valueChunk,
  valueKind,
} from './temporal-value.ts'

import type BigNumber from 'bignumber.js'
import type { SQL, SQLWrapper } from 'drizzle-orm'

import type { KindByColumnType } from './numeric-kind.ts'

/** Kind of an operand: a date and time type, an integer, or another number. */
type OperandKind = 'integer' | 'number' | TemporalKind

type TemporalKind = 'date' | 'interval' | 'time' | 'timestamp'

type TemporalOperator = '*' | '+' | '-' | '/'

/**
 * Kind of the result of each operation PostgreSQL defines on dates and times. `dateTime` is a `timestamp` none of the
 * operands holds: the one `date ± interval` returns.
 */
const resultKinds = {
  'date + integer': 'date',
  'date + interval': 'dateTime',
  'date - date': 'integer',
  'date - integer': 'date',
  'date - interval': 'dateTime',
  'integer * interval': 'interval',
  'integer + date': 'date',
  'interval * integer': 'interval',
  'interval * number': 'interval',
  'interval + date': 'dateTime',
  'interval + interval': 'interval',
  'interval + time': 'time',
  'interval + timestamp': 'timestamp',
  'interval - interval': 'interval',
  'interval / integer': 'interval',
  'interval / number': 'interval',
  'number * interval': 'interval',
  'time + interval': 'time',
  'time - interval': 'time',
  'time - time': 'interval',
  'timestamp + interval': 'timestamp',
  'timestamp - interval': 'timestamp',
  'timestamp - timestamp': 'interval',
} as const

type ResultKindOf<
  Operator extends TemporalOperator,
  Left,
  Right
> = Left extends string
  ? Right extends string
    ? `${Left} ${Operator} ${Right}` extends keyof ResultKinds
      ? ResultKinds[`${Left} ${Operator} ${Right}`]
      : never
    : never
  : never

type ResultKinds = typeof resultKinds

const kindByTemporalColumnType = {
  PgDate: 'date',
  PgDateString: 'date',
  PgInterval: 'interval',
  PgTime: 'time',
  PgTimestamp: 'timestamp',
  PgTimestampString: 'timestamp',
} as const

type ColumnOperandKind<ColumnType, Data> = ColumnType extends keyof KindByTemporalColumnType
  ? KindByTemporalColumnType[ColumnType]
  : ColumnType extends 'PgCustomColumn'
    ? DataKind<Data>
    : ColumnType extends keyof KindByColumnType
      ? KindByColumnType[ColumnType] extends 'int2' | 'int4'
        ? 'integer'
        : 'number'
      : never

type DataKind<D> = D extends Date | Temporal.Instant | Temporal.PlainDateTime
  ? 'timestamp'
  : D extends Temporal.PlainDate
    ? 'date'
    : D extends Temporal.PlainTime
      ? 'time'
      : D extends Temporal.Duration
        ? 'interval'
        : D extends BigNumber
          ? 'number'
          : never

/** Data of the first of `Operands` of `Kind`, `never` when none. */
type DataOfKind<Operands extends unknown[], Kind> = Operands extends [
  infer Head,
  ...infer Tail
]
  ? OperandKindOf<Head> extends Kind
    ? Head extends SQLWrapper
      ? NonNullable<ElementOf<Head>>
      : Head
    : DataOfKind<Tail, Kind>
  : never

/** Interval expression, outside `distinct()`. */
type IntervalOperand<E> = E extends Distinct
  ? never
  : E extends SQLWrapper
    ? [OperandKindOf<E>] extends ['interval']
        ? [OperandKindOf<E>] extends [never]
            ? never
            : E
        : never
    : never

type IsTemporal<Kind> = [Extract<Kind, TemporalKind>] extends [never]
  ? false
  : true

type KindByTemporalColumnType = typeof kindByTemporalColumnType

type NullOf<O> = O extends SQLWrapper ? Extract<ElementOf<O>, null> : never

/**
 * Kind of `O`: of its column type, or of the data of a custom column; registered for an expression of a date and
 * time type, directly or as the type of another expression, `number` for another expression of numbers; of its type
 * for a value.
 */
type OperandKindOf<O> = O extends Column
  ? ColumnOperandKind<O['_']['columnType'], NonNullable<ElementOf<O>>>
  : O extends TypedSQL<unknown, infer SqlType>
    ? SqlType extends SqlTypeOf<infer Source>
      ? OperandKindOf<Source>
      : SqlType
    : O extends SQLWrapper
      ? unknown extends ElementOf<O>
        ? never
        : NonNullable<ElementOf<O>> extends NumberData
          ? 'number'
          : never
      : O extends number
        ? 'integer'
        : DataKind<O>

type ResultKind = ResultKinds[keyof ResultKinds]

type TemporalData<A, B, Kind> = Kind extends 'dateTime'
  ? Temporal.PlainDateTime
  : Kind extends 'integer'
    ? number
    : Kind extends 'interval'
      ? [DataOfKind<[A, B], 'interval'>] extends [never]
          ? Temporal.Duration
          : DataOfKind<[A, B], 'interval'>
      : DataOfKind<[A, B], Kind>

/** `O`, or `never` when it is inside `distinct()` or has no kind. */
type TemporalOperand<O> = O extends Distinct
  ? never
  : [OperandKindOf<O>] extends [never]
      ? never
      : O

/**
 * `B`, or `never` to reject it when it is inside `distinct()`, when `A` and `B` are both values, or when PostgreSQL
 * defines no `Operator` for their kinds, one of them at least a date and time one.
 */
type TemporalPartner<
  Operator extends TemporalOperator,
  A,
  B
> = B extends Distinct
  ? never
  : A extends SQLWrapper
    ? TemporalPartnerOf<Operator, A, B>
    : B extends SQLWrapper
      ? TemporalPartnerOf<Operator, A, B>
      : never

type TemporalPartnerOf<Operator extends TemporalOperator, A, B> = IsTemporal<OperandKindOf<A> | OperandKindOf<B>> extends true
  ? [ResultKindOf<Operator, OperandKindOf<A>, OperandKindOf<B>>] extends [
      never
    ]
      ? never
      : B
  : never

/** Result of `A Operator B`, `NULL` when an operand is, registered with its PostgreSQL type. */
type TemporalResult<
  Operator extends TemporalOperator,
  A,
  B
> = ResultKindOf<Operator, OperandKindOf<A>, OperandKindOf<B>> extends infer Kind
  ? TypedSQL<
      NullOf<A> | NullOf<B> | TemporalData<A, B, Kind>,
      Kind extends 'dateTime' ? 'timestamp' : Kind & string
  >
  : never

/** Kind of the operand `column`, as {@link ColumnOperandKind} types it. */
function columnOperandKind(column: Column): OperandKind | undefined {
  if (isTemporalColumnType(column.columnType)) {
    return kindByTemporalColumnType[column.columnType]
  }

  const kind = columnKind(column)

  if (kind !== undefined) {
    return (kind === 'int2' || kind === 'int4') ? 'integer' : 'number'
  }

  return column.columnType === 'PgCustomColumn'
    ? sqlTypeKind(column.getSQLType())
    : undefined
}

function isOperandKind(kind: string): kind is OperandKind {
  return kind === 'integer' || kind === 'number' || isTemporalKind(kind)
}

function isResultKey(key: string): key is keyof ResultKinds {
  return Object.hasOwn(resultKinds, key)
}

function isTemporalColumnType(
  columnType: string
): columnType is keyof KindByTemporalColumnType {
  return Object.hasOwn(kindByTemporalColumnType, columnType)
}

function isTemporalKind(
  kind: string | undefined
): kind is TemporalKind {
  return (
    kind === 'timestamp'
    || kind === 'date'
    || kind === 'time'
    || kind === 'interval'
  )
}

/** Kind of `operand`, as {@link OperandKindOf} types it. */
function operandKind(operand: unknown): OperandKind | undefined {
  if (is(operand, Column)) {
    return columnOperandKind(operand)
  }

  if (isSQLWrapper(operand)) {
    const sqlType = sqlTypeOf(operand)

    return sqlType === undefined ? 'number' : registeredKind(sqlType)
  }

  return valueKind(operand)
}

/** Kind of a type {@link withSqlType} registered, or of the expression whose type {@link withSqlTypeOf} registered. */
function registeredKind(sqlType: string | SQLWrapper): OperandKind | undefined {
  if (typeof sqlType !== 'string') {
    return operandKind(sqlType)
  }

  return isOperandKind(sqlType) ? sqlType : undefined
}

function resultDecoder(
  kind: ResultKind,
  operands: readonly [unknown, unknown],
  kinds: readonly [OperandKind, OperandKind]
): Decoder<unknown> | undefined {
  if (kind === 'integer') {
    return undefined
  }

  if (kind === 'dateTime') {
    return plainDateTimeDecoder
  }

  const operand = operands[kinds.indexOf(kind)]

  if (operand === undefined) {
    // An interval between two dates and times.
    return intervalDecoder
  }

  return isSQLWrapper(operand)
    ? valueDecoder(operand)
    : temporalValue(operand)?.decoder
}

function sqlTypeKind(sqlType: string): TemporalKind | undefined {
  if ((/^timestamp\b/u).test(sqlType)) {
    return 'timestamp'
  }

  if (sqlType === 'date') {
    return 'date'
  }

  if ((/^time\b/u).test(sqlType)) {
    return 'time'
  }

  return (/^interval\b/u).test(sqlType) ? 'interval' : undefined
}

/** `(left operator right)` for operands of the kinds {@link operandKind} gives them, one of them at least a date and time one. */
function temporalOperation(
  operator: TemporalOperator,
  operands: readonly [unknown, unknown],
  kinds: readonly [OperandKind, OperandKind]
): SQL {
  const [left, right] = operands
  const [leftKind, rightKind] = kinds
  const key = `${leftKind} ${operator} ${rightKind}`

  if (!isResultKey(key)) {
    throw new TypeError(`PostgreSQL has no operator for ${key}`)
  }

  const kind = resultKinds[key]
  const operation = sql`(${isSQLWrapper(left) ? left : valueChunk(left, operator)} ${sql.raw(operator)} ${isSQLWrapper(right) ? right : valueChunk(right, operator)})`
  const decoder = resultDecoder(kind, operands, kinds)

  return withSqlType(
    decoder === undefined ? operation : operation.mapWith(decoder),
    kind === 'dateTime' ? 'timestamp' : kind
  )
}

export { isTemporalKind, operandKind, temporalOperation }
export type { IntervalOperand, OperandKind, OperandKindOf, TemporalKind, TemporalOperand, TemporalOperator, TemporalPartner, TemporalResult }
