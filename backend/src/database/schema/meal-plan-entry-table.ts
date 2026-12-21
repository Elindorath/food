import { index, integer, pgEnum, uuid } from 'drizzle-orm/pg-core'
import { plainDate } from 'drizzle-pg-dialect/columns/temporal-columns'
import { gte } from 'drizzle-pg-dialect/comparison/comparison'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { recipeTable } from './recipe-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { checkName, indexName } from './table-kinds/object-names.ts'
import { userTable } from './user-table.ts'

const mealSlotEnum = pgEnum('meal_slot', ['LUNCH', 'DINNER'])

const [mealPlanEntryTable, mealPlanEntryTriggers] = pgEntityTable(
  'meal_plan_entry',
  {
    userId: uuid('user_id').notNull(),
    date: plainDate('date').notNull(),
    // Within a slot, meals are ordered by their recipe's dish type rank, then by creation (UUIDv7 `id`).
    slot: mealSlotEnum('slot').notNull(),
    recipeId: uuid('recipe_id').notNull(),
    servings: integer('servings').notNull(),
    // Client time of the last change of `date` and `slot`, which move together; the latest change wins.
    placementChangedAt: buildTimestamp('placement_changed_at').notNull(),
    // Client time of the last change of `servings`; the latest change wins.
    servingsChangedAt: buildTimestamp('servings_changed_at').notNull(),
    // Soft delete: a write sent again does not bring the meal back.
    deletedAt: buildTimestamp('deleted_at'),
  },
  {
    businessKey: null,
    versioned: false,
    extraConfig: (table) => {
      return [
        checkConstraint(checkName(table.servings), gte(table.servings, 1)),
        index(indexName(table.userId, table.date)).on(table.userId, table.date),
      ]
    },
    foreignKeys: (table) => {
      return [
        { columns: [table.userId], index: false, onDelete: 'cascade', references: [userTable.id] },
        { columns: [table.recipeId], onDelete: 'restrict', references: [recipeTable.id] },
      ]
    },
  },
)

export {
  mealPlanEntryTable,
  mealPlanEntryTriggers,
  mealSlotEnum,
}
