import { text, uuid } from 'drizzle-orm/pg-core'
import { decimal, Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { ne } from 'drizzle-pg-dialect/comparison/comparison'

import { stockConsumptionTable } from './stock-consumption-table.ts'
import { stockItemTable } from './stock-item-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgComponentTable } from './table-kinds/component.ts'
import { checkName } from './table-kinds/object-names.ts'
import { unitTable } from './unit-table.ts'

/*
 * What a consumption changed in a batch, negative when taken. It adds to the batch's last count when it occurred after
 * it, in the same unit. One more decimal than the count: a gram taken from a batch counted in kilograms.
 */
const stockAdjustmentTable = pgComponentTable(
  'stock_adjustment',
  {
    stockConsumptionId: uuid('stock_consumption_id').notNull(),
    stockItemId: uuid('stock_item_id').notNull(),
    quantity: decimal('quantity', { precision: 10, scale: 3 }).notNull(),
    unitCode: text('unit_code').notNull(),
  },
  {
    extraConfig: (table) => {
      return [checkConstraint(checkName(table.quantity), ne(table.quantity, new Decimal(0)))]
    },
    foreignKeys: (table) => {
      return [
        { columns: [table.stockItemId], references: [stockItemTable.id] },
        { columns: [table.unitCode], references: [unitTable.code] },
      ]
    },
    key: (table) => {
      return { key: table.stockItemId, root: table.stockConsumptionId, rootReference: stockConsumptionTable.id }
    },
  },
)

export {
  stockAdjustmentTable,
}
