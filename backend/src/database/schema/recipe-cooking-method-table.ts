import { text, uuid } from 'drizzle-orm/pg-core'

import { cookingMethodTable } from './cooking-method-table.ts'
import { recipeTable } from './recipe-table.ts'
import { pgComponentTable } from './table-kinds/component.ts'

const recipeCookingMethodTable = pgComponentTable(
  'recipe_cooking_method',
  {
    recipeId: uuid('recipe_id').notNull(),
    methodCode: text('method_code').notNull(),
  },
  {
    foreignKeys: (table) => {
      return [{ columns: [table.methodCode], references: [cookingMethodTable.code] }]
    },
    key: (table) => {
      return { key: table.methodCode, root: table.recipeId, rootReference: recipeTable.id }
    },
  },
)

export {
  recipeCookingMethodTable,
}
