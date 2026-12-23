import { sql } from 'drizzle-orm'

import type { ArrayElementOf, ArrayExpression } from '../array-operators/array-operators.ts'
import type { ElementOf } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type NullOf<E> = Extract<ElementOf<E>, null>

/**
 * `array_position(array, element)`, the position, from 1, of the first `element` of `array`, `NULL` when it has none.
 * Elements are compared as by `is not distinct from`: a `NULL` `element` finds the first `NULL` element.
 * `element` is of the type of the elements, sent as a parameter.
 *
 * @example
 * arrayPosition(t.tags, 'vegan') // array_position("t"."tags", $1)
 * isNull(arrayPosition(t.tags, null)) // array_position("t"."tags", $1) is null: no NULL element
 */
function arrayPosition<A extends SQLWrapper>(
  array: ArrayExpression<A>,
  element: ArrayElementOf<A> | null,
): SQL<number | null> {
  return sql<number | null>`array_position(${array}, ${element})`
}

/**
 * `array_prepend(element, array)`, `array` with `element` first: `{element}` for a `NULL` `array`.
 * `element` is of the type of the elements, sent as a parameter.
 *
 * @example
 * arrayPrepend('vegan', t.tags) // array_prepend($1, "t"."tags")
 */
function arrayPrepend<A extends SQLWrapper>(element: ArrayElementOf<A>, array: ArrayExpression<A>): SQL<NonNullable<ElementOf<A>>> {
  return sql<NonNullable<ElementOf<A>>>`array_prepend(${element}, ${array})`
}

/**
 * `array_remove(array, element)`, `array` without any element equal to `element`, compared as by
 * `is not distinct from`. `element` is of the type of the elements, sent as a parameter.
 *
 * @example
 * arrayRemove(t.tags, 'vegan') // array_remove("t"."tags", $1)
 */
function arrayRemove<A extends SQLWrapper>(array: ArrayExpression<A>, element: ArrayElementOf<A> | null): SQL<ElementOf<A>> {
  return sql<ElementOf<A>>`array_remove(${array}, ${element})`
}

/**
 * `(array)[lower:upper]`, the elements of `array` from position `lower` to `upper`, from 1, bounds included: fewer
 * when `array` is shorter, an empty array when it has none in the range.
 *
 * @example
 * arraySlice(t.tags, 1, 10) // ("t"."tags")[$1:$2]
 */
function arraySlice<A extends SQLWrapper>(array: ArrayExpression<A>, lower: number, upper: number): SQL<ElementOf<A>> {
  return sql<ElementOf<A>>`(${array})[${lower}:${upper}]`
}

/**
 * `cardinality(array)`, the number of elements of `array`, all dimensions together: `0` for an empty array.
 *
 * @example
 * cardinality(t.tags) // cardinality("t"."tags")
 */
function cardinality<A extends SQLWrapper>(array: ArrayExpression<A>): SQL<number | NullOf<A>> {
  return sql<number | NullOf<A>>`cardinality(${array})`
}

export { arrayPosition, arrayPrepend, arrayRemove, arraySlice, cardinality }
