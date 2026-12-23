import { relations } from 'drizzle-orm'

import { ingredientTable } from '../ingredient-table.ts'
import { shoppingItemSourceTable } from '../shopping-item-source-table.ts'
import { shoppingItemTable } from '../shopping-item-table.ts'
import { shoppingRecipeNeedTable } from '../shopping-recipe-need-table.ts'
import { unitTable } from '../unit-table.ts'
import { userTable } from '../user-table.ts'

const shoppingItemRelations = relations(shoppingItemTable, ({ many, one }) => {
  return {
    addedUnit: one(unitTable, {
      fields: [shoppingItemTable.addedUnitCode],
      references: [unitTable.code],
    }),
    ingredient: one(ingredientTable, {
      fields: [shoppingItemTable.ingredientId],
      references: [ingredientTable.id],
    }),
    recipeNeeds: many(shoppingRecipeNeedTable),
    sources: many(shoppingItemSourceTable),
    user: one(userTable, {
      fields: [shoppingItemTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  shoppingItemRelations,
}
