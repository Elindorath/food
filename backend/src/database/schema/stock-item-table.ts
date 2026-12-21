import { index, text, uuid } from 'drizzle-orm/pg-core'
import { decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { plainDate } from 'drizzle-pg-dialect/columns/temporal-columns'

import { ingredientTable } from './ingredient-table.ts'
import { storageLocationTable } from './storage-location-table.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { indexName } from './table-kinds/object-names.ts'
import { unitTable } from './unit-table.ts'
import { userTable } from './user-table.ts'

// One row per batch: an ingredient may have several batches with different dates or locations.
const [stockItemTable, stockItemTriggers] = pgEntityTable(
  'stock_item',
  {
    userId: uuid('user_id').notNull(),
    ingredientId: uuid('ingredient_id').notNull(),
    quantity: decimal('quantity', { precision: 10, scale: 2 }).notNull(),
    unitCode: text('unit_code').notNull(),
    locationId: uuid('location_id').notNull(),
    bestBefore: plainDate('best_before'),
  },
  {
    businessKey: null,
    versioned: false,
    extraConfig: (table) => {
      return [
        index(indexName(table.userId, table.ingredientId)).on(table.userId, table.ingredientId),
        index(indexName(table.bestBefore)).on(table.bestBefore),
      ]
    },
    foreignKeys: (table) => {
      return [
        { columns: [table.userId], index: false, onDelete: 'cascade', references: [userTable.id] },
        { columns: [table.ingredientId], onDelete: 'restrict', references: [ingredientTable.id] },
        { columns: [table.unitCode], onDelete: 'no action', references: [unitTable.code] },
        { columns: [table.locationId], onDelete: 'restrict', references: [storageLocationTable.id] },
      ]
    },
  },
)

export {
  stockItemTable,
  stockItemTriggers,
}
