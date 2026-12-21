import { relations } from 'drizzle-orm'

import { recipeTable } from '../recipe-table.ts'
import { savedRecipeTable } from '../saved-recipe-table.ts'
import { userTable } from '../user-table.ts'

const savedRecipeRelations = relations(savedRecipeTable, ({ one }) => {
  return {
    recipe: one(recipeTable, {
      fields: [savedRecipeTable.recipeId],
      references: [recipeTable.id],
    }),
    user: one(userTable, {
      fields: [savedRecipeTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  savedRecipeRelations,
}
