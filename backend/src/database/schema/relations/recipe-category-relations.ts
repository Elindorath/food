import { relations } from 'drizzle-orm'

import { categoryTable } from '../category-table.ts'
import { recipeCategoryTable } from '../recipe-category-table.ts'
import { recipeTable } from '../recipe-table.ts'

const recipeCategoryRelations = relations(recipeCategoryTable, ({ one }) => {
  return {
    category: one(categoryTable, {
      fields: [recipeCategoryTable.categoryId],
      references: [categoryTable.id],
    }),
    recipe: one(recipeTable, {
      fields: [recipeCategoryTable.recipeId],
      references: [recipeTable.id],
    }),
  }
})

export {
  recipeCategoryRelations,
}
