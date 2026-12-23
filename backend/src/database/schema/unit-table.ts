import { pgEnum, text } from 'drizzle-orm/pg-core'
import { decimal } from 'drizzle-pg-dialect/columns/decimal-columns'

import { pgReferenceTable } from './table-kinds/reference.ts'

const unitDimensionEnum = pgEnum('unit_dimension', ['MASS', 'VOLUME', 'COUNT'])
const unitSystemEnum = pgEnum('unit_system', ['METRIC', 'US'])

const unitTable = pgReferenceTable(
  'unit',
  {
    // Written after a quantity (« 200 g »); empty when the label is written out instead.
    abbreviation: text('abbreviation').notNull(),
    code: text('code').notNull(),
    label: text('label').notNull(),
    dimension: unitDimensionEnum('dimension').notNull(),
    // Null for a unit of both systems, such as spoons and pieces.
    system: unitSystemEnum('system'),
    // Factor to the dimension's base unit (g or ml), exact for US units; null for count units.
    toBase: decimal('to_base', { precision: 14, scale: 10 }),
  },
  { key: (table) => {
    return [table.code]
  } },
)

export {
  unitDimensionEnum,
  unitSystemEnum,
  unitTable,
}
