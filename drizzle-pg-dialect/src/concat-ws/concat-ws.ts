import { sql } from 'drizzle-orm'

import { concatArguments } from '../concat/concat.ts'
import type { ConcatValue, ConcatValues } from '../concat/concat.ts'
import type { ElementOf, TextValue } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * `concat_ws(separator, value [, ...])`, the values written as text and joined by `separator`.
 *
 * `NULL` values are skipped, without their separator. The result is `NULL` only when `separator` is.
 * Expressions are written as PostgreSQL outputs them as text: `true` as `t`, dates in the session `DateStyle`.
 * Strings are sent as parameters, values as `text` ones: PostgreSQL can't infer the type of a parameter passed as
 * a value.
 *
 * @example
 * concatWs(' ', t.firstName, t.lastName) // concat_ws($1, "t"."first_name", "t"."last_name")
 */
function concatWs<
  S extends string | SQLWrapper,
  V extends [ConcatValue, ...ConcatValue[]]
>(
  separator: TextValue<S>,
  ...values: ConcatValues<V>
): SQL<string | Extract<ElementOf<S>, null>>
function concatWs(
  separator: string | SQLWrapper,
  ...values: ConcatValue[]
): SQL {
  return sql`concat_ws(${separator}, ${concatArguments(values)})`
}

export { concatWs }
