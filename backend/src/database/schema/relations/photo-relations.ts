import { relations } from 'drizzle-orm'

import { photoTable } from '../photo-table.ts'
import { userTable } from '../user-table.ts'

const photoRelations = relations(photoTable, ({ one }) => {
  return {
    createdByUser: one(userTable, {
      fields: [photoTable.createdByUserId],
      references: [userTable.id],
    }),
  }
})

export {
  photoRelations,
}
