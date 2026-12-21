import { relations } from 'drizzle-orm'

import { mealPlanEntryTable } from '../meal-plan-entry-table.ts'
import { recipeTable } from '../recipe-table.ts'
import { userTable } from '../user-table.ts'

const mealPlanEntryRelations = relations(mealPlanEntryTable, ({ one }) => {
  return {
    recipe: one(recipeTable, {
      fields: [mealPlanEntryTable.recipeId],
      references: [recipeTable.id],
    }),
    user: one(userTable, {
      fields: [mealPlanEntryTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  mealPlanEntryRelations,
}
