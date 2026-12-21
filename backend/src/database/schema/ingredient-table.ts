import { index, integer, text, uuid } from 'drizzle-orm/pg-core'
import { decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { between } from 'drizzle-pg-dialect/comparison/comparison'

import { aisleKindTable } from './aisle-kind-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { checkName, objectName } from './table-kinds/object-names.ts'
import { unitTable } from './unit-table.ts'
import { userTable } from './user-table.ts'

// The omnivore diet, the last of the diet ranks.
const MAX_DIET_RANK = 3

const [ingredientTable, ingredientTriggers] = pgEntityTable(
  'ingredient',
  {
    // Provenance only: every ingredient is visible to every user. Null for the initial catalogue.
    createdByUserId: uuid('created_by_user_id'),
    name: text('name').notNull(),
    defaultAisleCode: text('default_aisle_code').notNull(),
    defaultUnitCode: text('default_unit_code').notNull(),
    // Nutrition values are per 100 g.
    kcal: decimal('kcal', { precision: 6, scale: 1 }).notNull(),
    protein: decimal('protein', { precision: 5, scale: 1 }).notNull(),
    carbs: decimal('carbs', { precision: 5, scale: 1 }).notNull(),
    fat: decimal('fat', { precision: 5, scale: 1 }).notNull(),
    fiber: decimal('fiber', { precision: 5, scale: 1 }).notNull(),
    // 0 vegan, 1 vegetarian, 2 pescatarian, 3 omnivore. A recipe's diet is the max over its ingredients.
    dietRank: integer('diet_rank').notNull(),
  },
  {
    // Root of `ingredient_unit` and `ingredient_allergen`.
    versioned: true,
    businessKey: (table) => {
      return [table.name]
    },
    extraConfig: (table) => {
      return [
        checkConstraint(checkName(table.dietRank), between(table.dietRank, 0, MAX_DIET_RANK)),
        index(objectName('ix', table.id.table, 'name', 'trgm')).using('gin', table.name.op('gin_trgm_ops')),
      ]
    },
    foreignKeys: (table) => {
      return [
        { columns: [table.createdByUserId], onDelete: 'set null', references: [userTable.id] },
        { columns: [table.defaultAisleCode], onDelete: 'no action', references: [aisleKindTable.code] },
        { columns: [table.defaultUnitCode], onDelete: 'no action', references: [unitTable.code] },
      ]
    },
  },
)

export {
  ingredientTable,
  ingredientTriggers,
}
