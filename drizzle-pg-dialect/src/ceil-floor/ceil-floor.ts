import { rounding } from '../rounding/rounding.ts'
import type { RoundingArgument, RoundingResult } from '../rounding/rounding.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * `ceil(expression)`, the smallest integer greater than or equal to `expression`.
 * `numeric` values and SQL expressions keep their type and decoding, and other numbers become `double precision`.
 *
 * @example
 * ceil(t.price) // ceil("t"."price")
 * ceil(avg(t.rating)) // ceil(avg("t"."rating"))
 */
function ceil<E extends SQLWrapper>(
  expression: RoundingArgument<E>
): SQL<RoundingResult<E>>
function ceil(expression: SQLWrapper): SQL {
  return rounding('ceil', expression)
}

/**
 * `floor(expression)`, the largest integer less than or equal to `expression`.
 * `numeric` values and SQL expressions keep their type and decoding, and other numbers become `double precision`.
 *
 * @example
 * floor(t.price) // floor("t"."price")
 * floor(avg(t.rating)) // floor(avg("t"."rating"))
 */
function floor<E extends SQLWrapper>(
  expression: RoundingArgument<E>
): SQL<RoundingResult<E>>
function floor(expression: SQLWrapper): SQL {
  return rounding('floor', expression)
}

export { ceil, floor }
