import { relations } from 'drizzle-orm'

import { allergenTable } from '../allergen-table.ts'
import { ingredientAllergenTable } from '../ingredient-allergen-table.ts'
import { ingredientTable } from '../ingredient-table.ts'

const ingredientAllergenRelations = relations(ingredientAllergenTable, ({ one }) => {
  return {
    allergen: one(allergenTable, {
      fields: [ingredientAllergenTable.allergenId],
      references: [allergenTable.id],
    }),
    ingredient: one(ingredientTable, {
      fields: [ingredientAllergenTable.ingredientId],
      references: [ingredientTable.id],
    }),
  }
})

export {
  ingredientAllergenRelations,
}
