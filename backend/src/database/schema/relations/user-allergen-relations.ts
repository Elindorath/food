import { relations } from 'drizzle-orm'

import { allergenTable } from '../allergen-table.ts'
import { userAllergenTable } from '../user-allergen-table.ts'
import { userTable } from '../user-table.ts'

const userAllergenRelations = relations(userAllergenTable, ({ one }) => {
  return {
    allergen: one(allergenTable, {
      fields: [userAllergenTable.allergenId],
      references: [allergenTable.id],
    }),
    user: one(userTable, {
      fields: [userAllergenTable.userId],
      references: [userTable.id],
    }),
  }
})

export {
  userAllergenRelations,
}
