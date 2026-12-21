import { text, uuid } from 'drizzle-orm/pg-core'
import { decimal } from 'drizzle-pg-dialect/columns/decimal-columns'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { mealPlanEntryTable } from './meal-plan-entry-table.ts'
import { shoppingItemTable, shoppingStatusEnum } from './shopping-item-table.ts'
import { pgComponentTable } from './table-kinds/component.ts'
import { unitTable } from './unit-table.ts'

/*
 * The need of a planned meal for the item's ingredient, as the user saw it when checking or removing it.
 * A need that grows past `quantity` is to buy again for the difference.
 */
const shoppingItemSourceTable = pgComponentTable(
  'shopping_item_source',
  {
    shoppingItemId: uuid('shopping_item_id').notNull(),
    mealPlanEntryId: uuid('meal_plan_entry_id').notNull(),
    status: shoppingStatusEnum('status').notNull(),
    quantity: decimal('quantity', { precision: 10, scale: 2 }).notNull(),
    unitCode: text('unit_code').notNull(),
    // Client time of the last change of `status`; the latest change wins.
    changedAt: buildTimestamp('changed_at').notNull(),
  },
  {
    foreignKeys: (table) => {
      return [
        { columns: [table.mealPlanEntryId], references: [mealPlanEntryTable.id] },
        { columns: [table.unitCode], references: [unitTable.code] },
      ]
    },
    key: (table) => {
      return { key: table.mealPlanEntryId, root: table.shoppingItemId, rootReference: shoppingItemTable.id }
    },
  },
)

export {
  shoppingItemSourceTable,
}
