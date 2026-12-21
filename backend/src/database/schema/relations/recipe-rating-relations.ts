import { relations } from 'drizzle-orm'

import { recipeRatingTable } from '../recipe-rating-table.ts'
import { recipeTable } from '../recipe-table.ts'
import { userTable } from '../user-table.ts'

const recipeRatingRelations = relations(recipeRatingTable, ({ one }) => {
  return {
    recipe: one(recipeTable, {
      fields: [recipeRatingTable.recipeId],
      references: [recipeTable.id],
    }),
    user: one(userTable, {
      fields: [recipeRatingTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  recipeRatingRelations,
}
