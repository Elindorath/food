import { Column, is } from 'drizzle-orm'
import { PgCustomColumn } from 'drizzle-orm/pg-core'

import type { NumericColumnType } from '../expression/expression.ts'

import type BigNumber from 'bignumber.js'
import type { GetColumnData } from 'drizzle-orm'

type NumericKind =
  | 'float4'
  | 'float8'
  | 'int2'
  | 'int4'
  | 'int8'
  | 'numeric'

/** PostgreSQL type of the values of each number column type. */
const kindByColumnType = {
  PgBigInt53: 'int8',
  PgBigInt64: 'int8',
  PgBigSerial53: 'int8',
  PgBigSerial64: 'int8',
  PgDoublePrecision: 'float8',
  PgInteger: 'int4',
  PgNumeric: 'numeric',
  PgNumericBigInt: 'numeric',
  PgNumericNumber: 'numeric',
  PgReal: 'float4',
  PgSerial: 'int4',
  PgSmallInt: 'int2',
  PgSmallSerial: 'int2',
} as const satisfies { [ColumnType in NumericColumnType]: NumericKind }

/** PostgreSQL type of the values of the number column `C`, `never` for another column. */
type ColumnKindOf<C extends Column> = C['_']['columnType'] extends keyof KindByColumnType
  ? KindByColumnType[C['_']['columnType']]
  : IsDecimalColumn<C> extends true
    ? 'numeric'
    : never

/** Whether `C` is a custom column of `BigNumber` data, as `decimal()` declares: a `numeric`. */
type IsDecimalColumn<C> = C extends Column
  ? C['_']['columnType'] extends 'PgCustomColumn'
    ? [NonNullable<GetColumnData<C>>] extends [BigNumber]
        ? true
        : false
    : false
  : false

type KindByColumnType = typeof kindByColumnType

/** PostgreSQL type of the values of `operand` when it is a number column, a custom `numeric` one included. */
function columnKind(operand: unknown): NumericKind | undefined {
  if (is(operand, PgCustomColumn)) {
    return (/^numeric\b/u).test(operand.getSQLType()) ? 'numeric' : undefined
  }

  return (is(operand, Column) && isNumericColumnType(operand.columnType))
    ? kindByColumnType[operand.columnType]
    : undefined
}

function isNumericColumnType(
  columnType: string
): columnType is NumericColumnType {
  return Object.hasOwn(kindByColumnType, columnType)
}

export { columnKind, kindByColumnType }
export type { ColumnKindOf, IsDecimalColumn, KindByColumnType, NumericKind }
