import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import { sameTypeArguments, valueDecoder } from '../expression/expression.ts'
import type {
  ArgumentType,
  SameTypeArguments,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type AllNullable<F, Arguments extends unknown[]> = Arguments extends [
  infer Head,
  ...infer Tail
]
  ? null extends ArgumentType<F, Head>
    ? AllNullable<F, Tail>
    : false
  : true

/** Non-null types of the arguments, `null` included when all of them can be `NULL`. */
type ExtremumResult<F, Arguments extends unknown[]> = unknown extends ArgumentType<F, Arguments[number]>
  ? unknown
  : | (AllNullable<F, Arguments> extends true ? null : never)
    | NonNullable<ArgumentType<F, Arguments[number]>>

type NotDistinct<E> = E extends Distinct ? never : E

function extremum(
  functionName: 'greatest' | 'least',
  expression: SQLWrapper,
  values: readonly unknown[]
): SQL {
  return sql`${sql.raw(functionName)}(${sameTypeArguments(expression, values)})`.mapWith(
    valueDecoder(expression)
  )
}

/**
 * `greatest(expression, value [, ...])`, the largest argument.
 *
 * `NULL` arguments are skipped: the result is `NULL` only when all of them are.
 * Other arguments are expressions or values of the type of `expression`. Values are sent as parameters, encoded as
 * the column of `expression` encodes them: PostgreSQL gives them its type.
 * Values are decoded as `expression` decodes them.
 *
 * @example
 * greatest(t.updatedAt, t.publishedAt) // greatest("t"."updated_at", "t"."published_at")
 * greatest(t.servings, 1) // greatest("t"."servings", $1)
 */
function greatest<
  F extends SQLWrapper,
  const R extends [unknown, ...unknown[]]
>(
  expression: NotDistinct<F>,
  ...values: SameTypeArguments<F, R>
): SQL<ExtremumResult<F, [F, ...R]>>
function greatest(expression: SQLWrapper, ...values: unknown[]): SQL {
  return extremum('greatest', expression, values)
}

/**
 * `least(expression, value [, ...])`, the smallest argument, as {@link greatest} takes them.
 *
 * @example
 * least(t.startsAt, t.deadline) // least("t"."starts_at", "t"."deadline")
 * least(t.servings, 12) // least("t"."servings", $1)
 */
function least<
  F extends SQLWrapper,
  const R extends [unknown, ...unknown[]]
>(
  expression: NotDistinct<F>,
  ...values: SameTypeArguments<F, R>
): SQL<ExtremumResult<F, [F, ...R]>>
function least(expression: SQLWrapper, ...values: unknown[]): SQL {
  return extremum('least', expression, values)
}

export { greatest, least }
