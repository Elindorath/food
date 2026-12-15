import { relations } from 'drizzle-orm'

import { storageLocationTable } from '../storage-location-table.ts'
import { userTable } from '../user-table.ts'

const storageLocationRelations = relations(storageLocationTable, ({ one }) => {
  return {
    user: one(userTable, {
      fields: [storageLocationTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  storageLocationRelations,
}
