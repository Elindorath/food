import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import type {
  ElementOf,
  TextValue,
  TypedArgument,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/**
 * Array expression, custom columns included for their array data.
 * PostgreSQL can't infer the type of an array parameter passed to `array_to_string`.
 */
type ArrayArgument<A> = A extends Distinct
  ? never
  : TypedArgument<
    A,
    'PgArray',
    readonly unknown[] | null,
    readonly unknown[] | null
  >

type NullOf<E> = Extract<ElementOf<E>, null>

/**
 * `array_to_string(array, delimiter [, nullString])`, the elements of `array` joined by `delimiter`.
 *
 * Elements are written as PostgreSQL outputs them as text: `true` as `t`, dates in the session `DateStyle`.
 * `NULL` elements are skipped, or written as `nullString`.
 * The result is `NULL` when `array` or `delimiter` is.
 *
 * @example
 * arrayToString(t.tags, ', ') // array_to_string("t"."tags", $1)
 * arrayToString(t.tags, ', ', '?') // array_to_string("t"."tags", $1, $2)
 * arrayToString(arrayAgg(t.title), ', ') // array_to_string(array_agg("t"."title"), $1)
 */
function arrayToString<
  A extends SQLWrapper,
  D extends string | SQLWrapper,
  N extends string | SQLWrapper = never
>(
  array: ArrayArgument<A>,
  delimiter: TextValue<D>,
  nullString?: TextValue<N>
): SQL<string | NullOf<A> | NullOf<D>>
function arrayToString(
  array: SQLWrapper,
  delimiter: string | SQLWrapper,
  nullString?: string | SQLWrapper
): SQL {
  return nullString === undefined
    ? sql`array_to_string(${array}, ${delimiter})`
    : sql`array_to_string(${array}, ${delimiter}, ${nullString})`
}

export { arrayToString }
