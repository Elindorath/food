import { sql } from 'drizzle-orm'

import { withSqlType } from '../expression/expression.ts'
import type {
  ElementOf,
  TextValue,
  TypedSQL,
} from '../expression/expression.ts'
import { textSearchConfigChunk } from '../text-search-config/text-search-config.ts'
import type { TextSearchConfig } from '../text-search-config/text-search-config.ts'

import type { Column, SQL, SQLWrapper } from 'drizzle-orm'

/** Text value or expression, or `json` or `jsonb` column, whose string values are indexed. */
type DocumentArgument<D> = D extends Column
  ? D['_']['columnType'] extends 'PgJson' | 'PgJsonb'
    ? D
    : TextValue<D>
  : TextValue<D>

type NullOf<D> = Extract<ElementOf<D>, null>

type TsvectorSQL<D> = TypedSQL<string | NullOf<D>, 'tsvector'>

/**
 * `to_tsvector([config,] document)`, the lexemes of `document`, normalized by the text search configuration `config`,
 * with their positions.
 *
 * A configuration PostgreSQL installs is written in the SQL; another one is passed as an expression, such as
 * ``sql`'english_unaccent'` ``. Written in the SQL, the call is the one of an expression index, and can be one, unlike
 * the call without `config`, which reads the session `default_text_search_config`.
 * A string `document` is sent as a parameter.
 * The `tsvector` value is the text PostgreSQL returns, `NULL` when `document` is, and `tsvector` is registered as its
 * type.
 *
 * @example
 * toTsvector('english', t.title) // to_tsvector('english', "t"."title")
 * toTsvector('simple', 'Lemon tart') // to_tsvector('simple', $1)
 * toTsvector(t.title) // to_tsvector("t"."title")
 */
function toTsvector<D extends string | SQLWrapper>(
  document: DocumentArgument<D>
): TsvectorSQL<D>
function toTsvector<D extends string | SQLWrapper>(
  config: SQLWrapper | TextSearchConfig,
  document: DocumentArgument<D>
): TsvectorSQL<D>
function toTsvector(
  configOrDocument: string | SQLWrapper,
  document?: string | SQLWrapper
): SQL {
  if (document === undefined) {
    return withSqlType(sql`to_tsvector(${configOrDocument})`, 'tsvector')
  }

  return withSqlType(
    sql`to_tsvector(${textSearchConfigChunk(configOrDocument)}, ${document})`,
    'tsvector'
  )
}

export { toTsvector }
