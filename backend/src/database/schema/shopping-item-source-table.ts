import { text, uuid } from 'drizzle-orm/pg-core'
import { decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { uuidv7 } from 'drizzle-pg-dialect/uuidv7/uuidv7'

import { withDefault } from './column-helpers/with-default.ts'
import { mealPlanEntryTable } from './meal-plan-entry-table.ts'
import { recipeTable } from './recipe-table.ts'
import { shoppingItemTable } from './shopping-item-table.ts'
import { pgComponentTable } from './table-kinds/component.ts'
import { unitTable } from './unit-table.ts'

/*
 * A source points to a planned meal, to a recipe, or to neither when the item was added by hand.
 * No natural key: `id` completes the primary key.
 */
const shoppingItemSourceTable = pgComponentTable(
  'shopping_item_source',
  {
    shoppingItemId: uuid('shopping_item_id').notNull(),
    id: withDefault(uuid('id').notNull(), uuidv7()),
    mealPlanEntryId: uuid('meal_plan_entry_id'),
    recipeId: uuid('recipe_id'),
    // Raw quantity, before deducting stock.
    quantity: decimal('quantity', { precision: 10, scale: 2 }).notNull(),
    unitCode: text('unit_code').notNull(),
  },
  {
    foreignKeys: (table) => {
      return [
        { columns: [table.mealPlanEntryId], references: [mealPlanEntryTable.id] },
        { columns: [table.recipeId], references: [recipeTable.id] },
        { columns: [table.unitCode], references: [unitTable.code] },
      ]
    },
    key: (table) => {
      return { key: table.id, root: table.shoppingItemId, rootReference: shoppingItemTable.id }
    },
  },
)

export {
  shoppingItemSourceTable,
}
