import { relations } from 'drizzle-orm'

import { climateZoneTable } from '../climate-zone-table.ts'
import { userSettingsTable } from '../user-settings-table.ts'
import { userTable } from '../user-table.ts'

const userSettingsRelations = relations(userSettingsTable, ({ one }) => {
  return {
    climateZone: one(climateZoneTable, {
      fields: [userSettingsTable.climateZoneCode],
      references: [climateZoneTable.code],
    }),
    user: one(userTable, {
      fields: [userSettingsTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  userSettingsRelations,
}
