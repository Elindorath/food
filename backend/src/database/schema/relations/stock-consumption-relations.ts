import { relations } from 'drizzle-orm'

import { recipeTable } from '../recipe-table.ts'
import { stockConsumptionTable } from '../stock-consumption-table.ts'
import { userTable } from '../user-table.ts'

const stockConsumptionRelations = relations(stockConsumptionTable, ({ one }) => {
  return {
    recipe: one(recipeTable, {
      fields: [stockConsumptionTable.recipeId],
      references: [recipeTable.id],
    }),
    user: one(userTable, {
      fields: [stockConsumptionTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  stockConsumptionRelations,
}
