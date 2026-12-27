import { relations } from 'drizzle-orm'

import { climateZoneTable } from '../climate-zone-table.ts'
import { ingredientSeasonTable } from '../ingredient-season-table.ts'
import { ingredientTable } from '../ingredient-table.ts'

const ingredientSeasonRelations = relations(ingredientSeasonTable, ({ one }) => {
  return {
    ingredient: one(ingredientTable, {
      fields: [ingredientSeasonTable.ingredientId],
      references: [ingredientTable.id],
    }),
    zone: one(climateZoneTable, {
      fields: [ingredientSeasonTable.zoneCode],
      references: [climateZoneTable.code],
    }),
  }
})

export {
  ingredientSeasonRelations,
}
