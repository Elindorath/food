import { relations } from 'drizzle-orm'

import { climateZoneTable } from '../climate-zone-table.ts'
import { ingredientSeasonTable } from '../ingredient-season-table.ts'

const climateZoneRelations = relations(climateZoneTable, ({ many }) => {
  return {
    ingredientSeasons: many(ingredientSeasonTable),
  }
})

export {
  climateZoneRelations,
}
