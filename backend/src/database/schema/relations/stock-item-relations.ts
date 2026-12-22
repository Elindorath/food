import { relations } from 'drizzle-orm'

import { ingredientTable } from '../ingredient-table.ts'
import { stockItemTable } from '../stock-item-table.ts'
import { storageLocationKindTable } from '../storage-location-kind-table.ts'
import { unitTable } from '../unit-table.ts'
import { userTable } from '../user-table.ts'

const stockItemRelations = relations(stockItemTable, ({ one }) => {
  return {
    ingredient: one(ingredientTable, {
      fields: [stockItemTable.ingredientId],
      references: [ingredientTable.id],
    }),
    location: one(storageLocationKindTable, {
      fields: [stockItemTable.locationCode],
      references: [storageLocationKindTable.code],
    }),
    unit: one(unitTable, {
      fields: [stockItemTable.unitCode],
      references: [unitTable.code],
    }),
    user: one(userTable, {
      fields: [stockItemTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  stockItemRelations,
}
