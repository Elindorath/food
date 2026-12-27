import { relations } from 'drizzle-orm'

import { userSessionTable } from '../user-session-table.ts'
import { userTable } from '../user-table.ts'

const userSessionRelations = relations(userSessionTable, ({ one }) => {
  return {
    user: one(userTable, {
      fields: [userSessionTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  userSessionRelations,
}
