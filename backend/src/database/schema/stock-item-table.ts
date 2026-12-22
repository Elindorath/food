import { index, text, uuid } from 'drizzle-orm/pg-core'
import { decimal, Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { plainDate } from 'drizzle-pg-dialect/columns/temporal-columns'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { ingredientTable } from './ingredient-table.ts'
import { storageLocationKindTable } from './storage-location-kind-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { checkName, indexName } from './table-kinds/object-names.ts'
import { unitTable } from './unit-table.ts'
import { userTable } from './user-table.ts'

/*
 * One row per batch: an ingredient may have several batches with different dates or locations.
 * `quantity` is the last count; adjustments made after it, by `occurred_at`, will add to it.
 */
const [stockItemTable, stockItemTriggers] = pgEntityTable(
  'stock_item',
  {
    userId: uuid('user_id').notNull(),
    ingredientId: uuid('ingredient_id').notNull(),
    // Both null for a batch whose quantity is not known.
    quantity: decimal('quantity', { precision: 10, scale: 2 }),
    unitCode: text('unit_code'),
    // Client time of the last count, which sets `quantity` and `unit_code` together; the latest change wins.
    quantityChangedAt: buildTimestamp('quantity_changed_at').notNull(),
    locationCode: text('location_code').notNull(),
    // Client time of the last change of `location_code`; the latest change wins.
    locationChangedAt: buildTimestamp('location_changed_at').notNull(),
    bestBefore: plainDate('best_before'),
    // Client time of the last change of `best_before`; the latest change wins.
    bestBeforeChangedAt: buildTimestamp('best_before_changed_at').notNull(),
    // Soft delete: a write sent again does not bring the batch back.
    deletedAt: buildTimestamp('deleted_at'),
  },
  {
    businessKey: null,
    versioned: false,
    extraConfig: (table) => {
      return [
        checkConstraint(checkName(table.quantity), or(isNull(table.quantity), gt(table.quantity, new Decimal(0)))),
        checkConstraint(
          checkName(table.quantity, table.unitCode),
          or(and(isNull(table.quantity), isNull(table.unitCode)), and(isNotNull(table.quantity), isNotNull(table.unitCode))),
        ),
        index(indexName(table.userId, table.ingredientId)).on(table.userId, table.ingredientId),
        index(indexName(table.bestBefore)).on(table.bestBefore),
      ]
    },
    foreignKeys: (table) => {
      return [
        { columns: [table.userId], index: false, onDelete: 'cascade', references: [userTable.id] },
        { columns: [table.ingredientId], onDelete: 'restrict', references: [ingredientTable.id] },
        { columns: [table.unitCode], onDelete: 'no action', references: [unitTable.code] },
        { columns: [table.locationCode], onDelete: 'no action', references: [storageLocationKindTable.code] },
      ]
    },
  },
)

export {
  stockItemTable,
  stockItemTriggers,
}
