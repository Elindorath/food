import { boolean, pgEnum, text, uuid } from 'drizzle-orm/pg-core'
import { decimal, Decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { and, or } from 'drizzle-pg-dialect/logical/logical'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { ingredientTable } from './ingredient-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { checkName } from './table-kinds/object-names.ts'
import { unitTable } from './unit-table.ts'
import { userTable } from './user-table.ts'

// What became of a need: still to buy, bought, or not wanted.
const shoppingStatusEnum = pgEnum('shopping_status', ['PENDING', 'CHECKED', 'REMOVED'])

/*
 * What the user decided about an ingredient of the shopping list, which is otherwise computed from the planned meals.
 * Created by the first write about the ingredient; the needs of its planned meals are in `shopping_item_source`.
 */
const [shoppingItemTable, shoppingItemTriggers] = pgEntityTable(
  'shopping_item',
  {
    userId: uuid('user_id').notNull(),
    ingredientId: uuid('ingredient_id').notNull(),
    // Need added by hand, with an optional quantity.
    added: boolean('added').notNull().default(false),
    addedQuantity: decimal('added_quantity', { precision: 10, scale: 2 }),
    addedUnitCode: text('added_unit_code'),
    // Client time of the last change of the need added by hand; the latest change wins.
    addedChangedAt: buildTimestamp('added_changed_at'),
    addedStatus: shoppingStatusEnum('added_status').notNull().default('PENDING'),
    // Client time of the last change of `added_status`; the latest change wins.
    addedStatusChangedAt: buildTimestamp('added_status_changed_at'),
  },
  {
    // Each need is written on its own, the latest change winning: no version.
    versioned: false,
    businessKey: (table) => {
      return [table.userId, table.ingredientId]
    },
    extraConfig: (table) => {
      return [
        checkConstraint(checkName(table.addedQuantity), or(isNull(table.addedQuantity), gt(table.addedQuantity, new Decimal(0)))),
        checkConstraint(
          checkName(table.addedQuantity, table.addedUnitCode),
          or(and(isNull(table.addedQuantity), isNull(table.addedUnitCode)), and(isNotNull(table.addedQuantity), isNotNull(table.addedUnitCode))),
        ),
      ]
    },
    foreignKeys: (table) => {
      return [
        { columns: [table.userId], index: false, onDelete: 'cascade', references: [userTable.id] },
        { columns: [table.ingredientId], onDelete: 'restrict', references: [ingredientTable.id] },
        { columns: [table.addedUnitCode], onDelete: 'no action', references: [unitTable.code] },
      ]
    },
  },
)

export {
  shoppingItemTable,
  shoppingItemTriggers,
  shoppingStatusEnum,
}
