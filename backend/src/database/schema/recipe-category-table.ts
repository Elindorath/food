import { uuid } from 'drizzle-orm/pg-core'

import { categoryTable } from './category-table.ts'
import { recipeTable } from './recipe-table.ts'
import { pgComponentTable } from './table-kinds/component.ts'

const recipeCategoryTable = pgComponentTable(
  'recipe_category',
  {
    recipeId: uuid('recipe_id').notNull(),
    categoryId: uuid('category_id').notNull(),
  },
  {
    foreignKeys: (table) => {
      return [{ columns: [table.categoryId], references: [categoryTable.id] }]
    },
    key: (table) => {
      return { key: table.categoryId, root: table.recipeId, rootReference: recipeTable.id }
    },
  },
)

export {
  recipeCategoryTable,
}
