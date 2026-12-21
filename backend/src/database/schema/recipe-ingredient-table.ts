import { integer, text, unique, uuid } from 'drizzle-orm/pg-core'
import { Decimal, decimal } from 'drizzle-pg-dialect/columns/decimal-columns'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'

import { ingredientTable } from './ingredient-table.ts'
import { recipeTable } from './recipe-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgComponentTable } from './table-kinds/component.ts'
import { checkName, uniqueName } from './table-kinds/object-names.ts'
import { unitTable } from './unit-table.ts'

// An ingredient appears once per recipe: `ingredient_id` identifies the line within its recipe.
const recipeIngredientTable = pgComponentTable(
  'recipe_ingredient',
  {
    recipeId: uuid('recipe_id').notNull(),
    position: integer('position').notNull(),
    ingredientId: uuid('ingredient_id').notNull(),
    quantity: decimal('quantity', { precision: 10, scale: 2 }).notNull(),
    unitCode: text('unit_code').notNull(),
  },
  {
    extraConfig: (table) => {
      return [
        unique(uniqueName(table.recipeId, table.position)).on(table.recipeId, table.position),
        checkConstraint(checkName(table.position), gt(table.position, 0)),
        checkConstraint(checkName(table.quantity), gt(table.quantity, new Decimal(0))),
      ]
    },
    // The catalogue is shared by every user: an ingredient used in a recipe cannot be deleted.
    foreignKeys: (table) => {
      return [
        { columns: [table.ingredientId], references: [ingredientTable.id] },
        { columns: [table.unitCode], references: [unitTable.code] },
      ]
    },
    key: (table) => {
      return { key: table.ingredientId, root: table.recipeId, rootReference: recipeTable.id }
    },
  },
)

export {
  recipeIngredientTable,
}
