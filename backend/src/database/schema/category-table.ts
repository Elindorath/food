import { pgEnum, text, unique } from 'drizzle-orm/pg-core'

import { buildIdentity } from './column-helpers/build-identity.ts'
import { uniqueName } from './table-kinds/object-names.ts'
import { pgReferenceTable } from './table-kinds/reference.ts'

const categoryKindEnum = pgEnum('category_kind', ['DISH_TYPE', 'TAG'])

const categoryTable = pgReferenceTable(
  'category',
  {
    id: buildIdentity(),
    kind: categoryKindEnum('kind').notNull(),
    label: text('label').notNull(),
    imageUrl: text('image_url'),
  },
  {
    extraConfig: (table) => {
      return [unique(uniqueName(table.kind, table.label)).on(table.kind, table.label)]
    },
    key: (table) => {
      return [table.id]
    },
  },
)

export {
  categoryKindEnum,
  categoryTable,
}
