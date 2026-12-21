import { sql } from 'drizzle-orm'

import type { ElementOf, TextValue } from '../expression/expression.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type NullOf<E> = Extract<ElementOf<E>, null>

/**
 * `(text <% within)`, from the `pg_trgm` extension: whether the {@link wordSimilarity} of `text` in `within` is at
 * least `pg_trgm.word_similarity_threshold`, 0.6 by default. A `gin_trgm_ops` or `gist_trgm_ops` index on `within`
 * serves it. A string is sent as a parameter.
 *
 * @example
 * wordSimilar(unaccent(search), unaccent(t.title)) // (unaccent($1) <% unaccent("t"."title"))
 */
function wordSimilar<T extends string | SQLWrapper, W extends string | SQLWrapper>(
  text: TextValue<T>,
  within: TextValue<W>
): SQL<boolean | NullOf<T> | NullOf<W>>
function wordSimilar(text: string | SQLWrapper, within: string | SQLWrapper): SQL {
  return sql`(${text} <% ${within})`
}

/**
 * `word_similarity(text, within)`, from the `pg_trgm` extension: from 0 to 1, the greatest similarity between the
 * trigrams of `text` and those of a continuous extent of `within`. Case is ignored, accents are not. A string is sent
 * as a parameter.
 *
 * @example
 * wordSimilarity(search, t.title) // word_similarity($1, "t"."title")
 */
function wordSimilarity<T extends string | SQLWrapper, W extends string | SQLWrapper>(
  text: TextValue<T>,
  within: TextValue<W>
): SQL<number | NullOf<T> | NullOf<W>>
function wordSimilarity(text: string | SQLWrapper, within: string | SQLWrapper): SQL {
  return sql`word_similarity(${text}, ${within})`
}

export { wordSimilar, wordSimilarity }
