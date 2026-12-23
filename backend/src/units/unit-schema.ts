import * as z from 'zod'

import { createPageSchema } from '../common/zod/pagination-schema.ts'
import { unitDimensionEnum, unitSystemEnum } from '../database/schema/unit-table.ts'

const unitSchema = z.object({
  abbreviation: z.string(),
  code: z.string(),
  dimension: z.enum(unitDimensionEnum.enumValues),
  label: z.string(),
  system: z.enum(unitSystemEnum.enumValues).nullable().meta({ description: 'The system the unit belongs to; null for a unit of both.' }),
  toBase: z.number().nullable().meta({ description: 'Grams or milliliters in one unit; null for a count unit.' }),
}).meta({ id: 'Unit' })

const unitPageSchema = createPageSchema('UnitPage', unitSchema)

type UnitPage = z.output<typeof unitPageSchema>

export { unitPageSchema }
export type { UnitPage }
