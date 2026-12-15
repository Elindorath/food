import { uuid } from 'drizzle-orm/pg-core'

import { allergenTable } from './allergen-table.ts'
import { pgLinkTable } from './table-kinds/link.ts'
import { userTable } from './user-table.ts'

const [userAllergenTable, userAllergenTriggers] = pgLinkTable(
  'user_allergen',
  {
    userId: uuid('user_id').notNull(),
    allergenId: uuid('allergen_id').notNull(),
  },
  {
    modifiable: false,
    sides: (table) => {
      return [
        { column: table.userId, onDelete: 'cascade', references: userTable.id },
        { column: table.allergenId, onDelete: 'cascade', references: allergenTable.id },
      ]
    },
  },
)

export {
  userAllergenTable,
  userAllergenTriggers,
}
