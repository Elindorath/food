import { sql } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'
import type {
  ElementOf,
  TextColumnType,
  TypedArgument,
} from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Text, custom columns included for their `string` data. */
type TextArgument<E> = E extends Distinct
  ? never
  : TypedArgument<E, TextColumnType, string | null, string | null>

/**
 * `unaccent(text)`, `text` without its accents, from the `unaccent` extension.
 * A string is sent as a parameter.
 *
 * @example
 * unaccent(t.title) // unaccent("t"."title")
 * ilike(unaccent(t.title), unaccent(containsPattern(search))) // unaccent("t"."title") ilike unaccent($1)
 */
function unaccent(text: string): SQL<string>
function unaccent<E extends SQLWrapper>(
  text: TextArgument<E>
): SQL<string | Extract<ElementOf<E>, null>>
function unaccent(text: string | SQLWrapper): SQL {
  return sql`unaccent(${text})`
}

export { unaccent }
