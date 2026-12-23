import { relations } from 'drizzle-orm'

import { recipeTable } from '../recipe-table.ts'
import { shoppingItemTable } from '../shopping-item-table.ts'
import { shoppingRecipeNeedTable } from '../shopping-recipe-need-table.ts'
import { unitTable } from '../unit-table.ts'

const shoppingRecipeNeedRelations = relations(shoppingRecipeNeedTable, ({ one }) => {
  return {
    recipe: one(recipeTable, {
      fields: [shoppingRecipeNeedTable.recipeId],
      references: [recipeTable.id],
    }),
    shoppingItem: one(shoppingItemTable, {
      fields: [shoppingRecipeNeedTable.shoppingItemId],
      references: [shoppingItemTable.id],
    }),
    unit: one(unitTable, {
      fields: [shoppingRecipeNeedTable.unitCode],
      references: [unitTable.code],
    }),
  }
})

export {
  shoppingRecipeNeedRelations,
}
