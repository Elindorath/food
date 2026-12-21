import BigNumber from 'bignumber.js'
import { Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import * as z from 'zod'

// Plain decimal notation, e.g. `-12.50`: no exponent, no other base.
const DECIMAL_TEXT = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/u
const INVALID_DECIMAL = 'Invalid decimal number'

type DecimalConfig = { precision: number; scale?: number; } | { precision?: never; scale?: never; }

/*
 * Exact decimal, as a JSON number or, to keep digits a number can't hold, as a string (`"12.50"`).
 * `precision` and `scale` are those of the target `numeric` column: the value is rounded to its scale, half away from
 * zero as Postgres does, and rejected when it then has more integer digits than the column allows.
 */
export function decimalSchema({ precision, scale = 0 }: DecimalConfig = {}) {
  const finiteDecimalSchema = z.union([
    z.number(),
    z.string().regex(DECIMAL_TEXT, INVALID_DECIMAL),
  ]).transform((value, context) => {
    const parsed = new Decimal(value)

    if (!parsed.isFinite()) {
      context.addIssue({ code: 'custom', message: INVALID_DECIMAL })

      return z.NEVER
    }

    return parsed
  })

  if (precision === undefined) {
    return finiteDecimalSchema
  }

  return finiteDecimalSchema.transform((value, context) => {
    const rounded = value.decimalPlaces(scale, BigNumber.ROUND_HALF_UP)

    if (integerDigits(rounded) > precision - scale) {
      context.addIssue({ code: 'custom', message: `At most ${precision - scale} digits before the decimal point` })

      return z.NEVER
    }

    return rounded
  })
}

function integerDigits(value: BigNumber) {
  const integer = value.abs().integerValue(BigNumber.ROUND_DOWN)

  return integer.isZero() ? 0 : integer.toFixed(0).length
}
