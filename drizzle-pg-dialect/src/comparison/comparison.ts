import { bindIfParam, sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import type { ElementOf, SameTypeArgument } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** `NULL` when one of the operands is `NULL`. */
type ComparisonResult<L, R> = SQL<boolean | NullOf<L> | NullOf<R>>

type NotDistinct<E> = E extends Distinct ? never : E

type NullOf<E> = Extract<ElementOf<E>, null>

/** `NULL` when one of the operands is `NULL` and the others don't decide the result. */
type RangeResult<E, Low, High> = SQL<boolean | NullOf<E | High | Low>>

/**
 * `expression between low and high`, whether `low <= expression` and `expression <= high`: never true when
 * `low > high`. `low` and `high` are taken as `right` by {@link eq}.
 *
 * @example
 * between(t.day, from, to) // "t"."day" between $1 and $2
 */
function between<E extends SQLWrapper, const Low, const High>(
  expression: NotDistinct<E>,
  low: SameTypeArgument<E, Low>,
  high: SameTypeArgument<E, High>
): RangeResult<E, Low, High>
function between(expression: SQLWrapper, low: unknown, high: unknown): SQL {
  return sql`${expression} between ${bindIfParam(low, expression)} and ${bindIfParam(high, expression)}`
}

function comparison(operator: string, left: SQLWrapper, right: unknown): SQL {
  return sql`${left} ${sql.raw(operator)} ${bindIfParam(right, left)}`
}

/**
 * `left = right`.
 *
 * `right` is an expression or a value of the type of `left`. A value is sent as a parameter, encoded as the column of
 * `left` encodes it: PostgreSQL gives it its type. Types are compared as their TypeScript data: an `integer` and a
 * `numeric`, a `number` and a `BigNumber`, need a cast to be compared.
 *
 * @example
 * eq(t.id, 3) // "t"."id" = $1
 * eq(t.authorId, u.id) // "t"."author_id" = "u"."id"
 */
function eq<L extends SQLWrapper, const R>(
  left: NotDistinct<L>,
  right: SameTypeArgument<L, R>
): ComparisonResult<L, R>
function eq(left: SQLWrapper, right: unknown): SQL {
  return comparison('=', left, right)
}

/** `left > right`, as {@link eq}. */
function gt<L extends SQLWrapper, const R>(
  left: NotDistinct<L>,
  right: SameTypeArgument<L, R>
): ComparisonResult<L, R>
function gt(left: SQLWrapper, right: unknown): SQL {
  return comparison('>', left, right)
}

/** `left >= right`, as {@link eq}. */
function gte<L extends SQLWrapper, const R>(
  left: NotDistinct<L>,
  right: SameTypeArgument<L, R>
): ComparisonResult<L, R>
function gte(left: SQLWrapper, right: unknown): SQL {
  return comparison('>=', left, right)
}

/**
 * `left is distinct from right`, whether `left` and `right` differ, `NULL` counting as a value: false when both are
 * `NULL`, never `NULL`. `right` is taken as by {@link eq}.
 *
 * @example
 * isDistinctFrom(t.subtitle, t.title) // "t"."subtitle" is distinct from "t"."title"
 */
function isDistinctFrom<L extends SQLWrapper, const R>(
  left: NotDistinct<L>,
  right: SameTypeArgument<L, R>
): SQL<boolean>
function isDistinctFrom(left: SQLWrapper, right: unknown): SQL {
  return comparison('is distinct from', left, right)
}

/** `left < right`, as {@link eq}. */
function lt<L extends SQLWrapper, const R>(
  left: NotDistinct<L>,
  right: SameTypeArgument<L, R>
): ComparisonResult<L, R>
function lt(left: SQLWrapper, right: unknown): SQL {
  return comparison('<', left, right)
}

/** `left <= right`, as {@link eq}. */
function lte<L extends SQLWrapper, const R>(
  left: NotDistinct<L>,
  right: SameTypeArgument<L, R>
): ComparisonResult<L, R>
function lte(left: SQLWrapper, right: unknown): SQL {
  return comparison('<=', left, right)
}

/** `left <> right`, as {@link eq}. */
function ne<L extends SQLWrapper, const R>(
  left: NotDistinct<L>,
  right: SameTypeArgument<L, R>
): ComparisonResult<L, R>
function ne(left: SQLWrapper, right: unknown): SQL {
  return comparison('<>', left, right)
}

/** `expression not between low and high`, as {@link between}. */
function notBetween<E extends SQLWrapper, const Low, const High>(
  expression: NotDistinct<E>,
  low: SameTypeArgument<E, Low>,
  high: SameTypeArgument<E, High>
): RangeResult<E, Low, High>
function notBetween(expression: SQLWrapper, low: unknown, high: unknown): SQL {
  return sql`${expression} not between ${bindIfParam(low, expression)} and ${bindIfParam(high, expression)}`
}

export { between, eq, gt, gte, isDistinctFrom, lt, lte, ne, notBetween }
