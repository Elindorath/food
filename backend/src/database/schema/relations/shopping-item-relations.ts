import { relations } from 'drizzle-orm'

import { ingredientTable } from '../ingredient-table.ts'
import { shoppingItemSourceTable } from '../shopping-item-source-table.ts'
import { shoppingItemTable } from '../shopping-item-table.ts'
import { unitTable } from '../unit-table.ts'
import { userTable } from '../user-table.ts'

const shoppingItemRelations = relations(shoppingItemTable, ({ many, one }) => {
  return {
    ingredient: one(ingredientTable, {
      fields: [shoppingItemTable.ingredientId],
      references: [ingredientTable.id],
    }),
    sources: many(shoppingItemSourceTable),
    unit: one(unitTable, {
      fields: [shoppingItemTable.unitCode],
      references: [unitTable.code],
    }),
    user: one(userTable, {
      fields: [shoppingItemTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  shoppingItemRelations,
}
