import { integer, text, uuid } from 'drizzle-orm/pg-core'
import { duration } from 'drizzle-pg-dialect/columns/temporal-columns'
import { gt } from 'drizzle-pg-dialect/comparison/comparison'

import { recipeTable } from './recipe-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgComponentTable } from './table-kinds/component.ts'
import { checkName } from './table-kinds/object-names.ts'

// Rewritten as a whole with the recipe, so a position identifies a step only within one `recipe.version`.
const recipeStepTable = pgComponentTable(
  'recipe_step',
  {
    recipeId: uuid('recipe_id').notNull(),
    position: integer('position').notNull(),
    instruction: text('instruction').notNull(),
    duration: duration('duration'),
  },
  {
    extraConfig: (table) => {
      return [checkConstraint(checkName(table.position), gt(table.position, 0))]
    },
    key: (table) => {
      return { key: table.position, root: table.recipeId, rootReference: recipeTable.id }
    },
  },
)

export {
  recipeStepTable,
}
