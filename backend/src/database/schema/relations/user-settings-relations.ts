import { relations } from 'drizzle-orm'

import { userSettingsTable } from '../user-settings-table.ts'
import { userTable } from '../user-table.ts'

const userSettingsRelations = relations(userSettingsTable, ({ one }) => {
  return {
    user: one(userTable, {
      fields: [userSettingsTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  userSettingsRelations,
}
