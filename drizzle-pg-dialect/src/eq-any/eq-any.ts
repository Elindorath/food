import { Column, is, isSQLWrapper, SQL, sql } from 'drizzle-orm'

import type { ArrayElementOf, ArrayExpression } from '../array-operators/array-operators.ts'
import type { Distinct } from '../distinct/distinct.ts'
import type { ElementOf } from '../expression/expression.ts'

import type { SQLWrapper } from 'drizzle-orm'

/** Array expression `A`, or `never` to reject it when its type is known and isn't an array of values of `E`. */
type ArrayArgument<E, A> = A extends Distinct | SelectQuery
  ? never
  : unknown extends ElementOf<A>
    ? A
    : [ElementOf<A>] extends [ReadonlyArray<ElementOf<E> | null> | null]
        ? A
        : never

type NotDistinct<E> = E extends Distinct ? never : E

type NullOf<E> = Extract<ElementOf<E>, null>

/** Query `Q`, or `never` to reject it when the values it selects aren't of the type of `E`. */
type QueryArgument<E, Q extends SelectQuery> = [SelectedValue<Q>] extends [ElementOf<E> | null] ? Q : never

type SelectedValue<Q extends SelectQuery> = Q['_']['result'][number][keyof Q['_']['result'][number]]

/** Select query, as `queryBuilder.select({ field })` builds it. */
type SelectQuery = SQLWrapper & { _: { result: Array<{ [field: string]: unknown; }>; }; }

// Drizzle writes a query between parentheses itself: `any((select ...))` would read the query as an array expression.
function anyOperand(expression: SQLWrapper, values: readonly unknown[] | SQLWrapper): SQLWrapper {
  if (!isSQLWrapper(values)) {
    return sql`(${sql.param(is(expression, Column)
      ? values.map((value) => {
          return expression.mapToDriverValue(value)
        })
      : values)})`
  }

  return (is(values, SQL) || is(values, Column)) ? sql`(${values})` : values
}

/**
 * `expression = any(values)`, whether `expression` equals one of `values`.
 *
 * `values` is an array expression, a query selecting one column, or an array of values sent as a single parameter,
 * each encoded as the column of `expression` encodes it: the SQL is the same whatever the number of values, and an
 * empty array matches nothing.
 * The result is `NULL` when `expression` is `NULL`, or when no value matches and one of them is `NULL`.
 *
 * @example
 * eqAny(t.id, [1, 2]) // "t"."id" = any($1)
 * eqAny(t.title, t.tags) // "t"."title" = any("t"."tags")
 * eqAny(t.id, queryBuilder.select({ id: u.recipeId }).from(u)) // "t"."id" = any(select "recipe_id" from "u")
 */
function eqAny<E extends SQLWrapper>(
  expression: NotDistinct<E>,
  values: ReadonlyArray<NonNullable<ElementOf<E>>>
): SQL<boolean | NullOf<E>>
function eqAny<E extends SQLWrapper, Q extends SelectQuery>(
  expression: NotDistinct<E>,
  values: QueryArgument<E, Q>
): SQL<boolean | null>
function eqAny<E extends SQLWrapper, A extends SQLWrapper>(
  expression: NotDistinct<E>,
  values: ArrayArgument<E, A>
): SQL<boolean | null>
function eqAny(expression: SQLWrapper, values: readonly unknown[] | SQLWrapper): SQL {
  return sql`${expression} = any${anyOperand(expression, values)}`
}

/**
 * `value < all(values)`, whether `value` is less than every element of the array expression `values`: true for an
 * empty array. `value` is of the type of the elements, sent as a parameter.
 * The result is `NULL` when `values` is `NULL`, or when no element is less than or equal to `value` and one is `NULL`.
 *
 * @example
 * ltAll(0, t.positions) // $1 < all("t"."positions")
 */
function ltAll<A extends SQLWrapper>(
  value: NonNullable<ArrayElementOf<A>>,
  values: ArrayExpression<A>
): SQL<boolean | null> {
  return sql`${value} < all(${values})`
}

/**
 * `expression <> all(values)`, whether `expression` differs from every one of `values`, as {@link eqAny} takes them:
 * an empty array matches every non-`NULL` value.
 * The result is `NULL` when `expression` is `NULL`, or when no value equals it and one of them is `NULL`.
 *
 * @example
 * neAll(t.id, [1, 2]) // "t"."id" <> all($1)
 */
function neAll<E extends SQLWrapper>(
  expression: NotDistinct<E>,
  values: ReadonlyArray<NonNullable<ElementOf<E>>>
): SQL<boolean | NullOf<E>>
function neAll<E extends SQLWrapper, Q extends SelectQuery>(
  expression: NotDistinct<E>,
  values: QueryArgument<E, Q>
): SQL<boolean | null>
function neAll<E extends SQLWrapper, A extends SQLWrapper>(
  expression: NotDistinct<E>,
  values: ArrayArgument<E, A>
): SQL<boolean | null>
function neAll(expression: SQLWrapper, values: readonly unknown[] | SQLWrapper): SQL {
  return sql`${expression} <> all${anyOperand(expression, values)}`
}

export { eqAny, ltAll, neAll }
