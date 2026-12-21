import { text } from 'drizzle-orm/pg-core'

import { pgReferenceTable } from './table-kinds/reference.ts'

export const aisleKindTable = pgReferenceTable(
  'aisle_kind',
  {
    code: text('code').notNull(),
    label: text('label').notNull(),
  },
  {
    key: (table) => {
      return [table.code]
    },
  },
)
