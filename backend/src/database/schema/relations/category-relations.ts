import { relations } from 'drizzle-orm'

import { categoryTable } from '../category-table.ts'
import { recipeCategoryTable } from '../recipe-category-table.ts'

const categoryRelations = relations(categoryTable, ({ many }) => {
  return {
    recipeCategories: many(recipeCategoryTable),
  }
})

export {
  categoryRelations,
}
