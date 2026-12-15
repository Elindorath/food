import { pgEntityTable } from './table-kinds/entity.ts'

// Identifying data lives in `user_identity`.
const [userTable, userTriggers] = pgEntityTable('user', {}, { businessKey: null, versioned: false })

export {
  userTable,
  userTriggers,
}
