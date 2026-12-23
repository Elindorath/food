import { sql } from 'drizzle-orm'

import type { ElementOf, TextValue } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type NullOf<E> = Extract<ElementOf<E>, null>

/**
 * `expression ~* pattern`, whether `expression` matches the regular expression `pattern`, case ignored. Build
 * `pattern` with {@link wordStartPattern} from user input. A string is sent as a parameter.
 *
 * @example
 * regexMatchIgnoringCase(unaccent(t.title), unaccent(wordStartPattern(search))) // unaccent("t"."title") ~* unaccent($1)
 */
function regexMatchIgnoringCase<E extends SQLWrapper, P extends string | SQLWrapper>(
  expression: TextValue<E>,
  pattern: TextValue<P>
): SQL<boolean | NullOf<E> | NullOf<P>>
function regexMatchIgnoringCase(expression: SQLWrapper, pattern: string | SQLWrapper): SQL {
  return sql`${expression} ~* ${pattern}`
}

/** Regular expression of the texts with a word starting with `text`, its special characters matching themselves. */
function wordStartPattern(text: string): string {
  const escaped = text.replaceAll(/[\\^$.|?*+()[\]{}]/gu, String.raw`\$&`)

  return String.raw`\m${escaped}`
}

export { regexMatchIgnoringCase, wordStartPattern }
