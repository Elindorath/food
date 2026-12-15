import { relations } from 'drizzle-orm'

import { userRecentSearchTable } from '../user-recent-search-table.ts'
import { userTable } from '../user-table.ts'

const userRecentSearchRelations = relations(userRecentSearchTable, ({ one }) => {
  return {
    user: one(userTable, {
      fields: [userRecentSearchTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  userRecentSearchRelations,
}
