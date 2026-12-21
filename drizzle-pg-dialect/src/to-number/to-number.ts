import { sql } from 'drizzle-orm'

import { numericDecoder } from '../expression/expression.ts'
import type { ElementOf, TextValue } from '../expression/expression.ts'
import type { ParsingFormat } from '../format-template/format-template.ts'

import type BigNumber from 'bignumber.js'
import type { SQL, SQLWrapper } from 'drizzle-orm'

type NullOf<E> = Extract<ElementOf<E>, null>

/**
 * `to_number(text, format)`, the number `text` describes following `format`, a PostgreSQL formatting template.
 * PostgreSQL raises an error when `text` doesn't follow it. `D` and `G` follow the session `lc_numeric` locale.
 *
 * A string is sent as a parameter. Outside double quotes, letters of a literal `format` must form numeric patterns.
 * A format built at runtime is passed as an expression, such as ``sql`${format}` ``.
 * The `numeric` value is decoded to a `BigNumber`.
 *
 * @example
 * toNumber(t.amount, 'FM999G999D99') // to_number("t"."amount", $1)
 * toNumber('-12,345.67', 'S99G999D99') // to_number($1, $2)
 */
function toNumber<
  T extends string | SQLWrapper,
  F extends string | SQLWrapper
>(
  text: TextValue<T>,
  format: ParsingFormat<'to_number', F>
): SQL<BigNumber | NullOf<F> | NullOf<T>>
function toNumber(
  text: string | SQLWrapper,
  format: string | SQLWrapper
): SQL {
  return sql`to_number(${text}, ${format})`.mapWith(numericDecoder)
}

export { toNumber }
