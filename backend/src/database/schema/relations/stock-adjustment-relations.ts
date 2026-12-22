import { relations } from 'drizzle-orm'

import { stockAdjustmentTable } from '../stock-adjustment-table.ts'
import { stockConsumptionTable } from '../stock-consumption-table.ts'
import { stockItemTable } from '../stock-item-table.ts'
import { unitTable } from '../unit-table.ts'

const stockAdjustmentRelations = relations(stockAdjustmentTable, ({ one }) => {
  return {
    stockConsumption: one(stockConsumptionTable, {
      fields: [stockAdjustmentTable.stockConsumptionId],
      references: [stockConsumptionTable.id],
    }),
    stockItem: one(stockItemTable, {
      fields: [stockAdjustmentTable.stockItemId],
      references: [stockItemTable.id],
    }),
    unit: one(unitTable, {
      fields: [stockAdjustmentTable.unitCode],
      references: [unitTable.code],
    }),
  }
})

export {
  stockAdjustmentRelations,
}
