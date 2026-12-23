import { text, uuid } from 'drizzle-orm/pg-core'
import { decimal, Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { recipeTable } from './recipe-table.ts'
import { shoppingItemTable, shoppingStatusEnum } from './shopping-item-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgComponentTable } from './table-kinds/component.ts'
import { checkName } from './table-kinds/object-names.ts'
import { unitTable } from './unit-table.ts'

/*
 * What a recipe misses of the item's ingredient, added to the shopping list from the recipe. Never covered by the stock:
 * `quantity` is already what the stock lacks.
 */
const shoppingRecipeNeedTable = pgComponentTable(
  'shopping_recipe_need',
  {
    shoppingItemId: uuid('shopping_item_id').notNull(),
    recipeId: uuid('recipe_id').notNull(),
    status: shoppingStatusEnum('status').notNull(),
    quantity: decimal('quantity', { precision: 10, scale: 2 }).notNull(),
    unitCode: text('unit_code').notNull(),
    // Client time of the last change of the need or its status; the latest change wins.
    changedAt: buildTimestamp('changed_at').notNull(),
  },
  {
    extraConfig: (table) => {
      return [checkConstraint(checkName(table.quantity), gt(table.quantity, new Decimal(0)))]
    },
    foreignKeys: (table) => {
      return [
        { columns: [table.recipeId], references: [recipeTable.id] },
        { columns: [table.unitCode], references: [unitTable.code] },
      ]
    },
    key: (table) => {
      return { key: table.recipeId, root: table.shoppingItemId, rootReference: shoppingItemTable.id }
    },
  },
)

export {
  shoppingRecipeNeedTable,
}
