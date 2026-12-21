import { text } from 'drizzle-orm/pg-core'

import { pgReferenceTable } from './table-kinds/reference.ts'

export const cookingMethodTable = pgReferenceTable(
  'cooking_method',
  {
    code: text('code').notNull(),
    label: text('label').notNull(),
  },
  { key: (table) => {
    return [table.code]
  } },
)
