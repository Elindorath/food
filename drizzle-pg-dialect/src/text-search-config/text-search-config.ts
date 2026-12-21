import { sql } from 'drizzle-orm'

import type { SQLWrapper } from 'drizzle-orm'

/** Text search configurations PostgreSQL installs. */
const textSearchConfigs = [
  'simple',
  'arabic',
  'armenian',
  'basque',
  'catalan',
  'danish',
  'dutch',
  'english',
  'finnish',
  'french',
  'german',
  'greek',
  'hindi',
  'hungarian',
  'indonesian',
  'irish',
  'italian',
  'lithuanian',
  'nepali',
  'norwegian',
  'portuguese',
  'romanian',
  'russian',
  'serbian',
  'spanish',
  'swedish',
  'tamil',
  'turkish',
  'yiddish',
] as const

export type TextSearchConfig = typeof textSearchConfigs[number]

const installedConfigs: ReadonlySet<string> = new Set(textSearchConfigs)

/**
 * `config` written in the SQL when PostgreSQL installs it, which a definition, such as one of an index, can hold.
 * An expression, for another configuration, is kept as is.
 */
export function textSearchConfigChunk(config: string | SQLWrapper): SQLWrapper {
  if (typeof config !== 'string') {
    return config
  }

  if (!installedConfigs.has(config)) {
    throw new RangeError(`${config} isn't a text search configuration PostgreSQL installs`)
  }

  return sql.raw(`'${config}'`)
}
