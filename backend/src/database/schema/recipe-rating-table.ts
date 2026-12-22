import { integer, text, uuid } from 'drizzle-orm/pg-core'
import { between } from 'drizzle-pg-dialect/comparison/comparison'
import { isNotNull, isNull } from 'drizzle-pg-dialect/is-null/is-null'
import { or } from 'drizzle-pg-dialect/logical/logical'

import { buildTimestamp } from './column-helpers/build-timestamp.ts'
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
    // Null once the user removed the rating: the row keeps `changed_at`, which an older write replayed later loses to.
    value: integer('value'),
    // Seen by its author only.
    remark: text('remark'),
    // Client time of the last change; the latest change wins.
    changedAt: buildTimestamp('changed_at').notNull(),
  },
  {
    modifiable: true,
    extraConfig: (table) => {
      return [
        checkConstraint(checkName(table.value), between(table.value, MIN_RATING, MAX_RATING)),
        checkConstraint(checkName(table.remark), or(isNull(table.remark), isNotNull(table.value))),
      ]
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
