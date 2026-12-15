import { text, uuid } from 'drizzle-orm/pg-core'

import { pgExtensionTable } from './table-kinds/extension.ts'
import { userTable } from './user-table.ts'

/*
 * The data that identifies the person, out of reach of `app_readonly`. Erasure deletes the row: the other tables keep
 * `user_id`, now pseudonymous.
 */
const [userIdentityTable, userIdentityTriggers] = pgExtensionTable(
  'user_identity',
  {
    userId: uuid('user_id').notNull(),
    name: text('name').notNull(),
  },
  {
    privileges: { app_readonly: [], app_runtime: ['SELECT', 'INSERT', 'UPDATE', 'DELETE'] },
    parent: (table) => {
      return { column: table.userId, references: userTable.id }
    },
  },
)

export {
  userIdentityTable,
  userIdentityTriggers,
}
