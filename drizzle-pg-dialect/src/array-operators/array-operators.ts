import { bindIfParam, sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import type { ElementOf, SameTypeArgument } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Type of the elements of the array expression `A`, `unknown` when its type isn't known. */
type ArrayElementOf<A> = NonNullable<ElementOf<A>> extends ReadonlyArray<infer T> ? T : unknown

/** Array expression `E`, or `never` to reject it when its type is known and isn't an array. */
type ArrayExpression<E> = E extends Distinct
  ? never
  : unknown extends ElementOf<E>
    ? E
    : [ElementOf<E>] extends [readonly unknown[] | null]
        ? E
        : never

type ArrayResult<L, R> = SQL<boolean | NullOf<L> | NullOf<R>>

type NullOf<E> = Extract<ElementOf<E>, null>

/** `left <@ right`, whether every element of `left` is in `right`, as {@link arrayContains}: true for an empty `left`. */
function arrayContained<L extends SQLWrapper, const R>(
  left: ArrayExpression<L>,
  right: SameTypeArgument<L, R>
): ArrayResult<L, R>
function arrayContained(left: SQLWrapper, right: unknown): SQL {
  return arrayOperator('<@', left, right)
}

/**
 * `left @> right`, whether `left` contains every element of `right`: always true for an empty `right`.
 *
 * `right` is an array expression or an array of the type of `left`, sent as a single parameter, encoded as the column
 * of `left` encodes it.
 *
 * @example
 * arrayContains(t.tags, ['dessert', 'vegan']) // "t"."tags" @> $1
 */
function arrayContains<L extends SQLWrapper, const R>(
  left: ArrayExpression<L>,
  right: SameTypeArgument<L, R>
): ArrayResult<L, R>
function arrayContains(left: SQLWrapper, right: unknown): SQL {
  return arrayOperator('@>', left, right)
}

function arrayOperator(operator: string, left: SQLWrapper, right: unknown): SQL {
  return sql`${left} ${sql.raw(operator)} ${bindIfParam(right, left)}`
}

/** `left && right`, whether `left` and `right` have an element in common, as {@link arrayContains}. */
function arrayOverlaps<L extends SQLWrapper, const R>(
  left: ArrayExpression<L>,
  right: SameTypeArgument<L, R>
): ArrayResult<L, R>
function arrayOverlaps(left: SQLWrapper, right: unknown): SQL {
  return arrayOperator('&&', left, right)
}

export { arrayContained, arrayContains, arrayOverlaps }
export type { ArrayElementOf, ArrayExpression }
