import { rounding, scaledRounding } from '../rounding/rounding.ts'
import type {
  RoundingArgument,
  RoundingResult,
  ScalableColumnType,
  ScaledRoundingResult,
} from '../rounding/rounding.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * `trunc(expression [, scale])`, truncated toward zero to an integer or to `scale` decimal places.
 *
 * Without `scale`, `numeric` values and SQL expressions keep their type and decoding, and other numbers become
 * `double precision`.
 * With `scale`, the result is `numeric`: `numeric` columns decode it as their values, except in `bigint` mode,
 * whose values can't hold the decimals of a positive scale. Other results are decoded to a `BigNumber`.
 *
 * @example
 * trunc(t.price) // trunc("t"."price")
 * trunc(t.price, 2) // trunc("t"."price", $1)
 * trunc(avg(t.rating), 1) // trunc(avg("t"."rating"), $1)
 */
function trunc<E extends SQLWrapper>(
  expression: RoundingArgument<E>
): SQL<RoundingResult<E>>
function trunc<E extends SQLWrapper>(
  expression: RoundingArgument<E, ScalableColumnType>,
  scale: number | SQLWrapper
): SQL<ScaledRoundingResult<E>>
function trunc(
  expression: SQLWrapper,
  scale?: number | SQLWrapper
): SQL {
  return scale === undefined
    ? rounding('trunc', expression)
    : scaledRounding('trunc', expression, scale)
}

export { trunc }
