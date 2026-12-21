import { relations } from 'drizzle-orm'

import { aisleTable } from '../aisle-table.ts'
import { ingredientTable } from '../ingredient-table.ts'
import { unitTable } from '../unit-table.ts'
import { userIngredientPreferenceTable } from '../user-ingredient-preference-table.ts'
import { userTable } from '../user-table.ts'

const userIngredientPreferenceRelations = relations(userIngredientPreferenceTable, ({ one }) => {
  return {
    aisle: one(aisleTable, {
      fields: [userIngredientPreferenceTable.aisleId],
      references: [aisleTable.id],
    }),
    defaultUnit: one(unitTable, {
      fields: [userIngredientPreferenceTable.defaultUnitCode],
      references: [unitTable.code],
    }),
    ingredient: one(ingredientTable, {
      fields: [userIngredientPreferenceTable.ingredientId],
      references: [ingredientTable.id],
    }),
    user: one(userTable, {
      fields: [userIngredientPreferenceTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  userIngredientPreferenceRelations,
}
