import { uuid } from 'drizzle-orm/pg-core'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { recipeTable } from './recipe-table.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { userTable } from './user-table.ts'

// Ingredients taken from the stock for a cooked recipe; what it took from each batch is in `stock_adjustment`.
const [stockConsumptionTable, stockConsumptionTriggers] = pgEntityTable(
  'stock_consumption',
  {
    userId: uuid('user_id').notNull(),
    recipeId: uuid('recipe_id').notNull(),
    // Client time of the consumption, capped at the server's: it counts in a batch counted before it.
    occurredAt: buildTimestamp('occurred_at').notNull(),
    // An undone consumption no longer counts.
    cancelledAt: buildTimestamp('cancelled_at'),
  },
  {
    businessKey: null,
    versioned: false,
    foreignKeys: (table) => {
      return [
        { columns: [table.userId], onDelete: 'cascade', references: [userTable.id] },
        { columns: [table.recipeId], onDelete: 'restrict', references: [recipeTable.id] },
      ]
    },
  },
)

export {
  stockConsumptionTable,
  stockConsumptionTriggers,
}
