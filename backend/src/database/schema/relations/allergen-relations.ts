import { relations } from 'drizzle-orm'

import { allergenTable } from '../allergen-table.ts'
import { ingredientAllergenTable } from '../ingredient-allergen-table.ts'

const allergenRelations = relations(allergenTable, ({ many }) => {
  return {
    ingredientAllergens: many(ingredientAllergenTable),
  }
})

export {
  allergenRelations,
}
