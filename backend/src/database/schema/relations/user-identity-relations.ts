import { relations } from 'drizzle-orm'

import { userIdentityTable } from '../user-identity-table.ts'
import { userTable } from '../user-table.ts'

const userIdentityRelations = relations(userIdentityTable, ({ one }) => {
  return {
    user: one(userTable, {
      fields: [userIdentityTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  userIdentityRelations,
}
