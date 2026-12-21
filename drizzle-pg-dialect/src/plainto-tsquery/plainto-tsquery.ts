import { sql } from 'drizzle-orm'

import { withSqlType } from '../expression/expression.ts'
import type {
  ElementOf,
  TextValue,
  TypedSQL,
} from '../expression/expression.ts'
import { textSearchConfigChunk } from '../text-search-config/text-search-config.ts'
import type { TextSearchConfig } from '../text-search-config/text-search-config.ts'

import type { SQL, SQLWrapper } from 'drizzle-orm'

type TsquerySQL<T> = TypedSQL<string | Extract<ElementOf<T>, null>, 'tsquery'>

/**
 * `plainto_tsquery([config,] text)`, the query matching documents that hold every word of `text`, normalized by the
 * text search configuration `config`. Punctuation and operators in `text` are ignored, which suits user input.
 *
 * A configuration PostgreSQL installs is written in the SQL; another one is passed as an expression, such as
 * ``sql`'english_unaccent'` ``. Without `config`, the session `default_text_search_config` applies. The query matches
 * a document normalized by the same configuration.
 * A string `text` is sent as a parameter.
 * The `tsquery` value is the text PostgreSQL returns, `NULL` when `text` is, and `tsquery` is registered as its type.
 *
 * @example
 * plaintoTsquery('english', search) // plainto_tsquery('english', $1)
 * plaintoTsquery(search) // plainto_tsquery($1)
 */
function plaintoTsquery<T extends string | SQLWrapper>(
  text: TextValue<T>
): TsquerySQL<T>
function plaintoTsquery<T extends string | SQLWrapper>(
  config: SQLWrapper | TextSearchConfig,
  text: TextValue<T>
): TsquerySQL<T>
function plaintoTsquery(
  configOrText: string | SQLWrapper,
  text?: string | SQLWrapper
): SQL {
  if (text === undefined) {
    return withSqlType(sql`plainto_tsquery(${configOrText})`, 'tsquery')
  }

  return withSqlType(
    sql`plainto_tsquery(${textSearchConfigChunk(configOrText)}, ${text})`,
    'tsquery'
  )
}

export { plaintoTsquery }
