import { relations } from 'drizzle-orm'

import { aisleKindTable } from '../aisle-kind-table.ts'
import { ingredientAllergenTable } from '../ingredient-allergen-table.ts'
import { ingredientSeasonTable } from '../ingredient-season-table.ts'
import { ingredientTable } from '../ingredient-table.ts'
import { ingredientUnitTable } from '../ingredient-unit-table.ts'
import { recipeIngredientTable } from '../recipe-ingredient-table.ts'
import { unitTable } from '../unit-table.ts'
import { userTable } from '../user-table.ts'

const ingredientRelations = relations(ingredientTable, ({ many, one }) => {
  return {
    allergens: many(ingredientAllergenTable),
    createdByUser: one(userTable, {
      fields: [ingredientTable.createdByUserId],
      references: [userTable.id],
    }),
    defaultAisleKind: one(aisleKindTable, {
      fields: [ingredientTable.defaultAisleCode],
      references: [aisleKindTable.code],
    }),
    defaultUnit: one(unitTable, {
      fields: [ingredientTable.defaultUnitCode],
      references: [unitTable.code],
    }),
    recipeIngredients: many(recipeIngredientTable),
    seasons: many(ingredientSeasonTable),
    units: many(ingredientUnitTable),
  }
})

export {
  ingredientRelations,
}
