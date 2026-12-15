import { integer, uuid } from 'drizzle-orm/pg-core'
import { between } from 'drizzle-pg-dialect/comparison/comparison'

import { recipeTable } from './recipe-table.ts'
import { checkConstraint } from './table-kinds/check-constraint.ts'
import { pgLinkTable } from './table-kinds/link.ts'
import { checkName } from './table-kinds/object-names.ts'
import { userTable } from './user-table.ts'

const MIN_RATING = 1
const MAX_RATING = 5

const [recipeRatingTable, recipeRatingTriggers] = pgLinkTable(
  'recipe_rating',
  {
    recipeId: uuid('recipe_id').notNull(),
    userId: uuid('user_id').notNull(),
    value: integer('value').notNull(),
  },
  {
    modifiable: true,
    extraConfig: (table) => {
      return [checkConstraint(checkName(table.value), between(table.value, MIN_RATING, MAX_RATING))]
    },
    sides: (table) => {
      return [
        { column: table.recipeId, onDelete: 'cascade', references: recipeTable.id },
        { column: table.userId, onDelete: 'cascade', references: userTable.id },
      ]
    },
  },
)

export {
  recipeRatingTable,
  recipeRatingTriggers,
}
