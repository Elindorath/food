import { relations } from 'drizzle-orm'

import { passkeyTable } from '../passkey-table.ts'
import { userTable } from '../user-table.ts'

const passkeyRelations = relations(passkeyTable, ({ one }) => {
  return {
    user: one(userTable, {
      fields: [passkeyTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  passkeyRelations,
}
