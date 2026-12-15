import { relations } from 'drizzle-orm'

import { cookingMethodTable } from '../cooking-method-table.ts'
import { recipeCookingMethodTable } from '../recipe-cooking-method-table.ts'
import { recipeTable } from '../recipe-table.ts'

const recipeCookingMethodRelations = relations(recipeCookingMethodTable, ({ one }) => {
  return {
    method: one(cookingMethodTable, {
      fields: [recipeCookingMethodTable.methodCode],
      references: [cookingMethodTable.code],
    }),
    recipe: one(recipeTable, {
      fields: [recipeCookingMethodTable.recipeId],
      references: [recipeTable.id],
    }),
  }
})

export {
  recipeCookingMethodRelations,
}
