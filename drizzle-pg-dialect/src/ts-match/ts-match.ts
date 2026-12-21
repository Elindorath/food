import { sql } from 'drizzle-orm'

import type {
  ElementOf,
  TextValue,
  TypedSQL,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Text value or expression, other than a `tsquery`, which can't be matched against a query. */
type MatchedText<T> = T extends Tsquery ? never : TextValue<T>

type NullOf<E> = Extract<ElementOf<E>, null>

type Tsquery = TypedSQL<unknown, 'tsquery'>

type Tsvector = TypedSQL<unknown, 'tsvector'>

/**
 * `(left @@ right)`, whether a document matches a `tsquery`, `NULL` when an operand is:
 * - a `tsvector` and a `tsquery`, in either order: expressions whose PostgreSQL type is registered, such as the
 *   results of `toTsvector` and `plaintoTsquery`;
 * - a text and a `tsquery`. PostgreSQL converts the text with `to_tsvector` in the session
 *   `default_text_search_config`: no expression index serves the match. A string is sent as a parameter.
 *
 * @example
 * tsMatch(toTsvector('english', t.title), plaintoTsquery('english', search))
 * // (to_tsvector('english', "t"."title") @@ plainto_tsquery('english', $1))
 * tsMatch(t.title, plaintoTsquery('english', search)) // ("t"."title" @@ plainto_tsquery('english', $1))
 */
function tsMatch<V extends Tsvector, Q extends Tsquery>(
  vector: V,
  query: Q
): SQL<boolean | NullOf<Q> | NullOf<V>>
function tsMatch<Q extends Tsquery, V extends Tsvector>(
  query: Q,
  vector: V
): SQL<boolean | NullOf<Q> | NullOf<V>>
function tsMatch<T extends string | SQLWrapper, Q extends Tsquery>(
  text: MatchedText<T>,
  query: Q
): SQL<boolean | NullOf<Q> | NullOf<T>>
function tsMatch(left: string | SQLWrapper, right: SQLWrapper): SQL {
  return sql`(${left} @@ ${right})`
}

export { tsMatch }
