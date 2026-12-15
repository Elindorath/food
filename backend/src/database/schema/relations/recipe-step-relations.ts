import { relations } from 'drizzle-orm'

import { recipeStepTable } from '../recipe-step-table.ts'
import { recipeTable } from '../recipe-table.ts'

const recipeStepRelations = relations(recipeStepTable, ({ one }) => {
  return {
    recipe: one(recipeTable, {
      fields: [recipeStepTable.recipeId],
      references: [recipeTable.id],
    }),
  }
})

export {
  recipeStepRelations,
}
