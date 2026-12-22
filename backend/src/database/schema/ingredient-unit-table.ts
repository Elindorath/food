import { text, uuid } from 'drizzle-orm/pg-core'
import { decimal } from 'drizzle-pg-dialect/columns/decimal-columns'

import { ingredientTable } from './ingredient-table.ts'
import { pgComponentTable } from './table-kinds/component.ts'
import { unitTable } from './unit-table.ts'

// The units an ingredient is measured in.
const ingredientUnitTable = pgComponentTable(
  'ingredient_unit',
  {
    ingredientId: uuid('ingredient_id').notNull(),
    unitCode: text('unit_code').notNull(),
    // Converts this unit to grams for stock comparison and nutrition; null when not convertible.
    gramsPerUnit: decimal('grams_per_unit', { precision: 10, scale: 2 }),
  },
  {
    foreignKeys: (table) => {
      return [{ columns: [table.unitCode], references: [unitTable.code] }]
    },
    key: (table) => {
      return { key: table.unitCode, root: table.ingredientId, rootReference: ingredientTable.id }
    },
  },
)

export {
  ingredientUnitTable,
}
