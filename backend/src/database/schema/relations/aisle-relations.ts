import { relations } from 'drizzle-orm'

import { aisleKindTable } from '../aisle-kind-table.ts'
import { aisleTable } from '../aisle-table.ts'
import { storageLocationTable } from '../storage-location-table.ts'
import { userTable } from '../user-table.ts'

const aisleRelations = relations(aisleTable, ({ one }) => {
  return {
    defaultLocation: one(storageLocationTable, {
      fields: [aisleTable.defaultLocationId],
      references: [storageLocationTable.id],
    }),
    kind: one(aisleKindTable, {
      fields: [aisleTable.kindCode],
      references: [aisleKindTable.code],
    }),
    user: one(userTable, {
      fields: [aisleTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  aisleRelations,
}
