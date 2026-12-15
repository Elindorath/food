import { relations } from 'drizzle-orm'

import { mealPlanEntryTable } from '../meal-plan-entry-table.ts'
import { recipeTable } from '../recipe-table.ts'
import { shoppingItemSourceTable } from '../shopping-item-source-table.ts'
import { shoppingItemTable } from '../shopping-item-table.ts'
import { unitTable } from '../unit-table.ts'

const shoppingItemSourceRelations = relations(shoppingItemSourceTable, ({ one }) => {
  return {
    mealPlanEntry: one(mealPlanEntryTable, {
      fields: [shoppingItemSourceTable.mealPlanEntryId],
      references: [mealPlanEntryTable.id],
    }),
    recipe: one(recipeTable, {
      fields: [shoppingItemSourceTable.recipeId],
      references: [recipeTable.id],
    }),
    shoppingItem: one(shoppingItemTable, {
      fields: [shoppingItemSourceTable.shoppingItemId],
      references: [shoppingItemTable.id],
    }),
    unit: one(unitTable, {
      fields: [shoppingItemSourceTable.unitCode],
      references: [unitTable.code],
    }),
  }
})

export {
  shoppingItemSourceRelations,
}
