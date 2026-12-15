import { uuid } from 'drizzle-orm/pg-core'
import { uuidv7 } from 'drizzle-pg-dialect/uuidv7/uuidv7'

import { withDefault } from './with-default.ts'

// The table names its primary key with `primaryKeyConstraint()`.
export function buildIdentity() {
  return withDefault(uuid('id').notNull(), uuidv7())
}
