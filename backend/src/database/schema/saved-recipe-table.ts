import { uuid } from 'drizzle-orm/pg-core'

import { recipeTable } from './recipe-table.ts'
import { pgLinkTable } from './table-kinds/link.ts'
import { userTable } from './user-table.ts'

// Saved at `created_at`.
const [savedRecipeTable, savedRecipeTriggers] = pgLinkTable(
  'saved_recipe',
  {
    userId: uuid('user_id').notNull(),
    recipeId: uuid('recipe_id').notNull(),
  },
  {
    modifiable: false,
    sides: (table) => {
      return [
        { column: table.userId, onDelete: 'cascade', references: userTable.id },
        { column: table.recipeId, onDelete: 'cascade', references: recipeTable.id },
      ]
    },
  },
)

export {
  savedRecipeTable,
  savedRecipeTriggers,
}
