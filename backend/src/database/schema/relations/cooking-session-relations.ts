import { relations } from 'drizzle-orm'

import { cookingSessionTable } from '../cooking-session-table.ts'
import { mealPlanEntryTable } from '../meal-plan-entry-table.ts'
import { recipeTable } from '../recipe-table.ts'
import { userTable } from '../user-table.ts'

const cookingSessionRelations = relations(cookingSessionTable, ({ one }) => {
  return {
    mealPlanEntry: one(mealPlanEntryTable, {
      fields: [cookingSessionTable.mealPlanEntryId],
      references: [mealPlanEntryTable.id],
    }),
    recipe: one(recipeTable, {
      fields: [cookingSessionTable.recipeId],
      references: [recipeTable.id],
    }),
    user: one(userTable, {
      fields: [cookingSessionTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  cookingSessionRelations,
}
