import BigNumber from 'bignumber.js'
import { customType } from 'drizzle-orm/pg-core'

import { parameterEncoder } from '../parameter-encoder.ts'

/*
 * Exact decimal, as a Postgres `numeric`. Values must be created with `Decimal`, which holds the project configuration:
 * `toString()` and `toJSON()` never use exponential notation, divisions keep 20 decimals, rounded half up.
 */
// eslint-disable-next-line @typescript-eslint/naming-convention -- A BigNumber constructor, called with `new`.
const Decimal = BigNumber.clone({
  DECIMAL_PLACES: 20,
  EXPONENTIAL_AT: 1e9,
  ROUNDING_MODE: BigNumber.ROUND_HALF_UP,
})

// Postgres rounds values to the scale of the column, and rejects those with more integer digits than it allows.
type DecimalConfig = { precision: number; scale?: number; } | { precision?: never; scale?: never; }

function decimal(name: string, { precision, scale }: DecimalConfig = {}) {
  // eslint-disable-next-line id-denylist -- Key that drizzle's `customType` requires.
  return customType<{ data: BigNumber; driverData: string; }>({
    dataType: () => {
      return `numeric${typeModifier(precision, scale)}`
    },
    fromDriver: (value) => {
      return parseNumeric(value)
    },
    toDriver: (value) => {
      return formatNumeric(value)
    },
  })(name)
}

// All digits, without exponent. `NaN` and `±Infinity` are written as Postgres reads them.
function formatNumeric(value: BigNumber): string {
  return value.toFixed()
}

function parseNumeric(value: BigNumber.Value): BigNumber {
  return new Decimal(value)
}

function typeModifier(precision: number | undefined, scale: number | undefined) {
  if (precision === undefined) {
    return ''
  }

  return scale === undefined ? `(${precision})` : `(${precision}, ${scale})`
}

/*
 * A `BigNumber.clone()` has its own prototype: values created with `BigNumber` aren't instances of `Decimal`.
 * `BigNumber.max()`, `min()` and `sum()` create such values, even from `Decimal` operands.
 */
const decimalParameterEncoders = [parameterEncoder(Decimal, formatNumeric), parameterEncoder(BigNumber, formatNumeric)]

export { Decimal, decimal, decimalParameterEncoders, formatNumeric, parseNumeric }
