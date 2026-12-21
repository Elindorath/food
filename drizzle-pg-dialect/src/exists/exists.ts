import { sql } from 'drizzle-orm'

import type { SQL, SQLWrapper } from 'drizzle-orm'

/** Select query, which Drizzle writes between parentheses: an SQL expression isn't, nor an aliased subquery. */
type SelectQuery = SQLWrapper & { _: { result: unknown; }; }

/**
 * `exists (query)`, whether `query` returns a row. Never `NULL`.
 *
 * @example
 * exists(queryBuilder.select({ id: u.id }).from(u).where(queryCondition(eq(u.recipeId, t.id)))) // exists (select "id" from "u" where ...)
 */
function exists(query: SelectQuery): SQL<boolean> {
  return sql`exists ${query}`
}

/** `not exists (query)`, whether `query` returns no row, as {@link exists}. */
function notExists(query: SelectQuery): SQL<boolean> {
  return sql`not exists ${query}`
}

export { exists, notExists }
