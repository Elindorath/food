import { integer, text, uuid } from 'drizzle-orm/pg-core'
import { between } from 'drizzle-pg-dialect/comparison/comparison'

import { ALL_MONTHS } from '../season-months.ts'

import { climateZoneTable } from './climate-zone-table.ts'
import { ingredientTable } from './ingredient-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgComponentTable } from './table-kinds/component.ts'
import { checkName } from './table-kinds/object-names.ts'

// Months an ingredient is in season in a zone. Without a row, the ingredient has no season there: it suits every month.
const ingredientSeasonTable = pgComponentTable(
  'ingredient_season',
  {
    ingredientId: uuid('ingredient_id').notNull(),
    zoneCode: text('zone_code').notNull(),
    // One bit per month, from 1 for January to 2048 for December (`season-months.ts`): neither none nor all of them.
    seasonMonths: integer('season_months').notNull(),
  },
  {
    extraConfig: (table) => {
      return [checkConstraint(checkName(table.seasonMonths), between(table.seasonMonths, 1, ALL_MONTHS - 1))]
    },
    foreignKeys: (table) => {
      return [{ columns: [table.zoneCode], references: [climateZoneTable.code] }]
    },
    key: (table) => {
      return { key: table.zoneCode, root: table.ingredientId, rootReference: ingredientTable.id }
    },
  },
)

export {
  ingredientSeasonTable,
}
