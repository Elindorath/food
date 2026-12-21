import { sql } from 'drizzle-orm'

import type { ElementOf, TextValue } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type NullOf<E> = Extract<ElementOf<E>, null>

type PatternResult<E, P> = SQL<boolean | NullOf<E> | NullOf<P>>

/** Pattern of the texts that contain `text`, its `%`, `_` and `\` matching themselves. */
function containsPattern(text: string): string {
  return `%${escapePattern(text)}%`
}

function escapePattern(text: string): string {
  return text.replaceAll(/[\\%_]/gu, '\\$&')
}

/**
 * `expression ilike pattern`, as {@link like}, case ignored.
 *
 * @example
 * ilike(unaccent(t.title), unaccent(containsPattern(search))) // unaccent("t"."title") ilike unaccent($1)
 */
function ilike<E extends SQLWrapper, P extends string | SQLWrapper>(
  expression: TextValue<E>,
  pattern: TextValue<P>
): PatternResult<E, P>
function ilike(expression: SQLWrapper, pattern: string | SQLWrapper): SQL {
  return patternMatch('ilike', expression, pattern)
}

/**
 * `expression like pattern`, whether `expression` matches `pattern`. In `pattern`, `%` matches any text, `_` any
 * character, and `\` escapes the next character: build it with {@link containsPattern} from user input.
 * A string is sent as a parameter.
 *
 * @example
 * like(t.title, 'Pie%') // "t"."title" like $1
 */
function like<E extends SQLWrapper, P extends string | SQLWrapper>(
  expression: TextValue<E>,
  pattern: TextValue<P>
): PatternResult<E, P>
function like(expression: SQLWrapper, pattern: string | SQLWrapper): SQL {
  return patternMatch('like', expression, pattern)
}

/** `expression not ilike pattern`, as {@link ilike}. */
function notIlike<E extends SQLWrapper, P extends string | SQLWrapper>(
  expression: TextValue<E>,
  pattern: TextValue<P>
): PatternResult<E, P>
function notIlike(expression: SQLWrapper, pattern: string | SQLWrapper): SQL {
  return patternMatch('not ilike', expression, pattern)
}

/** `expression not like pattern`, as {@link like}. */
function notLike<E extends SQLWrapper, P extends string | SQLWrapper>(
  expression: TextValue<E>,
  pattern: TextValue<P>
): PatternResult<E, P>
function notLike(expression: SQLWrapper, pattern: string | SQLWrapper): SQL {
  return patternMatch('not like', expression, pattern)
}

function patternMatch(operator: string, expression: SQLWrapper, pattern: string | SQLWrapper): SQL {
  return sql`${expression} ${sql.raw(operator)} ${pattern}`
}

/** Pattern of the texts that start with `text`, as {@link containsPattern}. */
function startsWithPattern(text: string): string {
  return `${escapePattern(text)}%`
}

export { containsPattern, ilike, like, notIlike, notLike, startsWithPattern }
