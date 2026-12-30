import { index, integer, pgEnum, text, unique, uuid } from 'drizzle-orm/pg-core'
import { decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { between } from 'drizzle-pg-dialect/comparison/comparison'

import { aisleKindTable } from './aisle-kind-table.ts'
import { buildTimestamp } from './column-helpers/build-timestamp.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgEntityTable } from './table-kinds/entity.ts'
import { checkName, objectName, uniqueName } from './table-kinds/object-names.ts'
import { unitTable } from './unit-table.ts'
import { userTable } from './user-table.ts'

// The omnivore diet, the last of the diet ranks.
const MAX_DIET_RANK = 3

// Something to cook with, a dish already made, or the product of one brand.
const ingredientKindEnum = pgEnum('ingredient_kind', ['INGREDIENT', 'PREPARED', 'BRANDED'])

const [ingredientTable, ingredientTriggers] = pgEntityTable(
  'ingredient',
  {
    // Provenance only: every ingredient is visible to every user. Null for the initial catalogue.
    createdByUserId: uuid('created_by_user_id'),
    name: text('name').notNull(),
    defaultAisleCode: text('default_aisle_code').notNull(),
    defaultUnitCode: text('default_unit_code').notNull(),
    // Nutrition values are per 100 g; null when unknown, as for an ingredient a user created.
    kcal: decimal('kcal', { precision: 6, scale: 1 }),
    protein: decimal('protein', { precision: 5, scale: 1 }),
    carbs: decimal('carbs', { precision: 5, scale: 1 }),
    fat: decimal('fat', { precision: 5, scale: 1 }),
    fiber: decimal('fiber', { precision: 5, scale: 1 }),
    // 0 vegan, 1 vegetarian, 2 pescatarian, 3 omnivore; null when unknown. A recipe's diet is the max over its ingredients.
    dietRank: integer('diet_rank'),
    // Null when unknown, as for an ingredient a user created.
    kind: ingredientKindEnum('kind'),
    // The food whose nutrition values are given, such as `bls:G100100`: its source, then its id there. Null for an ingredient not imported.
    sourceFoodId: text('source_food_id'),
    // The last change by an administrator, which the imports leave as it is. Null before the first.
    curatedAt: buildTimestamp('curated_at'),
  },
  {
    // Root of `ingredient_unit`, `ingredient_allergen` and `ingredient_season`.
    versioned: true,
    businessKey: (table) => {
      return [table.name]
    },
    extraConfig: (table) => {
      return [
        unique(uniqueName(table.sourceFoodId)).on(table.sourceFoodId),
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
  ingredientKindEnum,
  ingredientTable,
  ingredientTriggers,
}
