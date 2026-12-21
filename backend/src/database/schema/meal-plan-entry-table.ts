import { index, integer, pgEnum, uuid } from 'drizzle-orm/pg-core'
import { plainDate } from 'drizzle-pg-dialect/columns/temporal-columns'
import { gte } from 'drizzle-pg-dialect/comparison/comparison'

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
    // Several meals may share a slot; position orders them.
    slot: mealSlotEnum('slot').notNull(),
    position: integer('position').notNull(),
    recipeId: uuid('recipe_id').notNull(),
    servings: integer('servings').notNull(),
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
