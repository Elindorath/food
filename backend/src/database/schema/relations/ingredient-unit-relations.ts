import { relations } from 'drizzle-orm'

import { ingredientTable } from '../ingredient-table.ts'
import { ingredientUnitTable } from '../ingredient-unit-table.ts'
import { unitTable } from '../unit-table.ts'

const ingredientUnitRelations = relations(ingredientUnitTable, ({ one }) => {
  return {
    ingredient: one(ingredientTable, {
      fields: [ingredientUnitTable.ingredientId],
      references: [ingredientTable.id],
    }),
    unit: one(unitTable, {
      fields: [ingredientUnitTable.unitCode],
      references: [unitTable.code],
    }),
  }
})

export {
  ingredientUnitRelations,
}
