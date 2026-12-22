import { boolean, text, uuid } from 'drizzle-orm/pg-core'

import { aisleTable } from './aisle-table.ts'
import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { ingredientTable } from './ingredient-table.ts'
import { pgLinkTable } from './table-kinds/link.ts'
import { unitTable } from './unit-table.ts'
import { userTable } from './user-table.ts'

const [userIngredientPreferenceTable, userIngredientPreferenceTriggers] = pgLinkTable(
  'user_ingredient_preference',
  {
    userId: uuid('user_id').notNull(),
    ingredientId: uuid('ingredient_id').notNull(),
    // Overrides the aisle derived from Ingredient.defaultAisleCode.
    aisleId: uuid('aisle_id'),
    defaultUnitCode: text('default_unit_code'),
    // Staples are never added to the shopping list.
    isStaple: boolean('is_staple').notNull().default(false),
    // Client time of the last change of `is_staple`, null before the first; the latest change wins.
    stapleChangedAt: buildTimestamp('staple_changed_at'),
  },
  {
    modifiable: true,
    foreignKeys: (table) => {
      return [
        { columns: [table.aisleId], onDelete: 'set null', references: [aisleTable.id] },
        { columns: [table.defaultUnitCode], onDelete: 'no action', references: [unitTable.code] },
      ]
    },
    sides: (table) => {
      return [
        { column: table.userId, onDelete: 'cascade', references: userTable.id },
        { column: table.ingredientId, onDelete: 'cascade', references: ingredientTable.id },
      ]
    },
  },
)

export {
  userIngredientPreferenceTable,
  userIngredientPreferenceTriggers,
}
