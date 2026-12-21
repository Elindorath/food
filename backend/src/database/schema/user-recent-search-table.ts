import { text, uuid } from 'drizzle-orm/pg-core'
import { cardinality } from 'drizzle-pg-dialect/array-functions/array-functions'
import { lte } from 'drizzle-pg-dialect/comparison/comparison'

import { withDefault } from './column-helpers/with-default.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgExtensionTable } from './table-kinds/extension.ts'
import { checkName } from './table-kinds/object-names.ts'
import { userTable } from './user-table.ts'

const RECENT_SEARCH_LIMIT = 10

/*
 * A search goes first, without its earlier occurrence, and the list is cut to the limit, in one statement:
 * `queries = (array_prepend($query, array_remove(queries, $query)))[1:limit]`.
 */
const [userRecentSearchTable, userRecentSearchTriggers] = pgExtensionTable(
  'user_recent_search',
  {
    userId: uuid('user_id').notNull(),
    // Most recent first.
    queries: withDefault(text('queries').array().notNull(), []),
  },
  {
    extraConfig: (table) => {
      return [
        checkConstraint(checkName(table.queries), lte(cardinality(table.queries), RECENT_SEARCH_LIMIT)),
      ]
    },
    parent: (table) => {
      return { column: table.userId, references: userTable.id }
    },
  },
)

export {
  RECENT_SEARCH_LIMIT,
  userRecentSearchTable,
  userRecentSearchTriggers,
}
