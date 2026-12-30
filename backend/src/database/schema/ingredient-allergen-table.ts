import { boolean, uuid } from 'drizzle-orm/pg-core'

import { allergenTable } from './allergen-table.ts'
import { ingredientTable } from './ingredient-table.ts'
import { pgComponentTable } from './table-kinds/component.ts'

// The allergens an ingredient contains, or may contain. Without a row, nothing says that it contains the allergen.
const ingredientAllergenTable = pgComponentTable(
  'ingredient_allergen',
  {
    ingredientId: uuid('ingredient_id').notNull(),
    allergenId: uuid('allergen_id').notNull(),
    // False when nobody could tell: the filters leave the ingredient out all the same.
    isCertain: boolean('is_certain').notNull().default(true),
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
