import { relations } from 'drizzle-orm'

import { photoTable } from '../photo-table.ts'
import { recipeCookingMethodTable } from '../recipe-cooking-method-table.ts'
import { recipeIngredientTable } from '../recipe-ingredient-table.ts'
import { recipeRatingTable } from '../recipe-rating-table.ts'
import { recipeStepTable } from '../recipe-step-table.ts'
import { recipeTable } from '../recipe-table.ts'
import { userTable } from '../user-table.ts'

const recipeRelations = relations(recipeTable, ({ many, one }) => {
  return {
    createdByUser: one(userTable, {
      fields: [recipeTable.createdByUserId],
      references: [userTable.id],
    }),
    photo: one(photoTable, {
      fields: [recipeTable.photoId],
      references: [photoTable.id],
    }),
    ratings: many(recipeRatingTable),
    recipeCookingMethods: many(recipeCookingMethodTable),
    recipeIngredients: many(recipeIngredientTable),
    steps: many(recipeStepTable),
  }
})

export {
  recipeRelations,
}
