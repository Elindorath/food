import { uuid } from 'drizzle-orm/pg-core'

import { allergenTable } from './allergen-table.ts'
import { ingredientTable } from './ingredient-table.ts'
import { pgComponentTable } from './table-kinds/component.ts'

const ingredientAllergenTable = pgComponentTable(
  'ingredient_allergen',
  {
    ingredientId: uuid('ingredient_id').notNull(),
    allergenId: uuid('allergen_id').notNull(),
  },
  {
    foreignKeys: (table) => {
      return [{ columns: [table.allergenId], references: [allergenTable.id] }]
    },
    key: (table) => {
      return { key: table.allergenId, root: table.ingredientId, rootReference: ingredientTable.id }
    },
  },
)

export {
  ingredientAllergenTable,
}
