import { relations } from 'drizzle-orm'

import { ingredientTable } from '../ingredient-table.ts'
import { recipeIngredientTable } from '../recipe-ingredient-table.ts'
import { recipeTable } from '../recipe-table.ts'
import { unitTable } from '../unit-table.ts'

const recipeIngredientRelations = relations(recipeIngredientTable, ({ one }) => {
  return {
    ingredient: one(ingredientTable, {
      fields: [recipeIngredientTable.ingredientId],
      references: [ingredientTable.id],
    }),
    recipe: one(recipeTable, {
      fields: [recipeIngredientTable.recipeId],
      references: [recipeTable.id],
    }),
    unit: one(unitTable, {
      fields: [recipeIngredientTable.unitCode],
      references: [unitTable.code],
    }),
  }
})

export {
  recipeIngredientRelations,
}
