import { is, isSQLWrapper, Param as Parameter, Placeholder, SQL, sql, StringChunk } from 'drizzle-orm'

import type { Distinct } from '../distinct/distinct.ts'

import type { SQLChunk, SQLWrapper } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'

type NotDistinct<E> = E extends Distinct ? never : E

type SortOptions = {

  /** Where `NULL` values go. By default, PostgreSQL sorts them as greater than any value: last in `asc`, first in `desc`. */
  nulls?: 'first' | 'last';
}

/**
 * `expression asc`, an ascending sort key, with `nulls first` or `nulls last` when `options.nulls` is given.
 *
 * @example
 * asc(t.title) // "t"."title" asc
 * asc(t.publishedAt, { nulls: 'first' }) // "t"."published_at" asc nulls first
 */
function asc<E extends SQLWrapper>(expression: NotDistinct<E>, options: SortOptions = {}): SQL {
  return sortKey(expression, 'asc', options)
}

/**
 * `expression desc`, a descending sort key, as {@link asc}.
 *
 * @example
 * desc(t.updatedAt, { nulls: 'last' }) // "t"."updated_at" desc nulls last
 */
function desc<E extends SQLWrapper>(expression: NotDistinct<E>, options: SortOptions = {}): SQL {
  return sortKey(expression, 'desc', options)
}

function sortKey(expression: SQLWrapper, direction: 'asc' | 'desc', { nulls }: SortOptions): SQL {
  const sorted = sql`${expression} ${sql.raw(direction)}`

  return nulls === undefined ? sorted : sql`${sorted} nulls ${sql.raw(nulls)}`
}

const sortKeywords = /^(?:\s|asc|desc|nulls|first|last)*$/iu

/** Whether `chunk` has no column, name or SQL text but sort keywords: the same value for every row. */
function isConstant(chunk: SQLChunk): boolean {
  if (is(chunk, SQL)) {
    return chunk.queryChunks.every((element) => {
      return isConstant(element)
    })
  }

  if (is(chunk, StringChunk)) {
    return chunk.value.every((text) => {
      return sortKeywords.test(text)
    })
  }

  return is(chunk, Parameter) || is(chunk, Placeholder) || !isSQLWrapper(chunk)
}

/**
 * `key, ...`, the sort keys of a query, for `.orderBy()`. A key made of parameters only throws: PostgreSQL sorts by
 * `$1` as by a constant, without error.
 *
 * @example
 * db.select().from(t).orderBy(sortKeys(desc(t.updatedAt), t.id)) // order by "t"."updated_at" desc, "t"."id"
 */
function sortKeys(...keys: [PgColumn | SQL, ...Array<PgColumn | SQL>]): SQL {
  const constant = keys.find((key) => {
    return isConstant(key)
  })

  if (constant !== undefined) {
    throw new Error('A sort key made of parameters only sorts by a constant: please sort by a column or an expression of one')
  }

  return sql.join(keys, sql`, `)
}

export { asc, desc, isConstant, sortKeys }
