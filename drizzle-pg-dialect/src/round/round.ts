import { rounding, scaledRounding } from '../rounding/rounding.ts'
import type {
  RoundingArgument,
  RoundingResult,
  ScalableColumnType,
  ScaledRoundingResult,
} from '../rounding/rounding.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * `round(expression [, scale])`, to the nearest integer or to `scale` decimal places.
 *
 * Without `scale`, `numeric` values and SQL expressions keep their type and decoding, and other numbers become
 * `double precision`.
 * With `scale`, the result is `numeric`: `numeric` columns decode it as their values, except in `bigint` mode,
 * whose values can't hold the decimals of a positive scale. Other results are decoded to a `BigNumber`.
 *
 * @example
 * round(t.price) // round("t"."price")
 * round(t.price, 2) // round("t"."price", $1)
 * round(avg(t.rating), 1) // round(avg("t"."rating"), $1)
 */
function round<E extends SQLWrapper>(
  expression: RoundingArgument<E>
): SQL<RoundingResult<E>>
function round<E extends SQLWrapper>(
  expression: RoundingArgument<E, ScalableColumnType>,
  scale: number | SQLWrapper
): SQL<ScaledRoundingResult<E>>
function round(
  expression: SQLWrapper,
  scale?: number | SQLWrapper
): SQL {
  return scale === undefined
    ? rounding('round', expression)
    : scaledRounding('round', expression, scale)
}

export { round }
