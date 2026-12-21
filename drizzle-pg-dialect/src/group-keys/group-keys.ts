import { sql } from 'drizzle-orm'

import { isConstant } from '../asc-desc/asc-desc.ts'

import type { SQL } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'

/**
 * `key, ...`, the grouping keys of a query, for `.groupBy()`. A key made of parameters only throws: PostgreSQL groups
 * by `$1` as by a constant, all rows together, without error.
 *
 * @example
 * db.select({ authorId: t.authorId, recipes: count() }).from(t).groupBy(groupKeys(t.authorId)) // group by "t"."author_id"
 */
export function groupKeys(...keys: [PgColumn | SQL, ...Array<PgColumn | SQL>]): SQL {
  if (keys.some((key) => {
    return isConstant(key)
  })) {
    throw new Error('A grouping key made of parameters only groups by a constant: please group by a column or an expression of one')
  }

  return sql.join(keys, sql`, `)
}
