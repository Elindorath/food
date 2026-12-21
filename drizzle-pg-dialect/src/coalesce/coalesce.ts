import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import { sameTypeArguments, valueDecoder } from '../expression/expression.ts'
import type {
  ArgumentType,
  SameTypeArguments,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Non-null types of the arguments up to the first one that can't be `NULL`, the type of the last one otherwise. */
type CoalesceResult<F, Arguments extends unknown[]> = Arguments extends [
  infer Head,
  ...infer Tail
]
  ? Tail extends []
    ? ArgumentType<F, Head>
    : unknown extends ArgumentType<F, Head>
      ? unknown
      : null extends ArgumentType<F, Head>
        ? CoalesceResult<F, Tail> | NonNullable<ArgumentType<F, Head>>
        : ArgumentType<F, Head>
  : never

type NotDistinct<E> = E extends Distinct ? never : E

/**
 * `coalesce(expression, fallback [, ...])`, the first argument that isn't `NULL`.
 *
 * Fallbacks are expressions or values of the type of `expression`. Values are sent as parameters, encoded as the
 * column of `expression` encodes them: PostgreSQL gives them its type.
 * Values are decoded as `expression` decodes them.
 *
 * @example
 * coalesce(t.subtitle, t.title) // coalesce("t"."subtitle", "t"."title")
 * coalesce(t.authorId, 0) // coalesce("t"."author_id", $1)
 * coalesce(avg(t.rating), '0') // coalesce(avg("t"."rating"), $1)
 */
function coalesce<
  F extends SQLWrapper,
  const R extends [unknown, ...unknown[]]
>(
  expression: NotDistinct<F>,
  ...fallbacks: SameTypeArguments<F, R>
): SQL<CoalesceResult<F, [F, ...R]>>
function coalesce(
  expression: SQLWrapper,
  ...fallbacks: unknown[]
): SQL {
  return sql`coalesce(${sameTypeArguments(expression, fallbacks)})`.mapWith(
    valueDecoder(expression)
  )
}

export { coalesce }
