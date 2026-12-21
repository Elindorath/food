import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import { sameTypeArguments, valueDecoder } from '../expression/expression.ts'
import type {
  ElementOf,
  SameTypeArgument,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type NotDistinct<E> = E extends Distinct ? never : E

/**
 * `nullif(expression, value)`, `NULL` when `expression` equals `value`, `expression` otherwise.
 *
 * `value` is an expression or a value of the type of `expression`. A value is sent as a parameter, encoded as the
 * column of `expression` encodes it: PostgreSQL gives it its type.
 * Values are decoded as `expression` decodes them.
 *
 * @example
 * nullIf(t.subtitle, '') // nullif("t"."subtitle", $1)
 * nullIf(t.servings, 0) // nullif("t"."servings", $1)
 */
function nullIf<F extends SQLWrapper, const V>(
  expression: NotDistinct<F>,
  value: SameTypeArgument<F, V>
): SQL<ElementOf<F> | null>
function nullIf(expression: SQLWrapper, value: unknown): SQL {
  return sql`nullif(${sameTypeArguments(expression, [value])})`.mapWith(
    valueDecoder(expression)
  )
}

export { nullIf }
