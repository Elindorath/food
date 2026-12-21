import { boolean, text, uuid } from 'drizzle-orm/pg-core'
import { decimal } from 'drizzle-pg-dialect/columns/decimal-columns'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { ingredientTable } from './ingredient-table.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { unitTable } from './unit-table.ts'
import { userTable } from './user-table.ts'

const [shoppingItemTable, shoppingItemTriggers] = pgEntityTable(
  'shopping_item',
  {
    userId: uuid('user_id').notNull(),
    ingredientId: uuid('ingredient_id').notNull(),
    // max(0, sources − available stock), unless quantityOverridden.
    quantity: decimal('quantity', { precision: 10, scale: 2 }).notNull(),
    unitCode: text('unit_code').notNull(),
    quantityOverridden: boolean('quantity_overridden').notNull().default(false),
    checkedAt: buildTimestamp('checked_at'),
    // Kept so that recomputing the list does not bring the item back.
    removedAt: buildTimestamp('removed_at'),
  },
  {
    businessKey: null,
    // Root of `shopping_item_source`.
    versioned: true,
    foreignKeys: (table) => {
      return [
        { columns: [table.userId], onDelete: 'cascade', references: [userTable.id] },
        { columns: [table.ingredientId], onDelete: 'restrict', references: [ingredientTable.id] },
        { columns: [table.unitCode], onDelete: 'no action', references: [unitTable.code] },
      ]
    },
  },
)

export {
  shoppingItemTable,
  shoppingItemTriggers,
}
