import * as z from 'zod'

import { createPageSchema } from '../common/zod/pagination-schema.ts'
import { unitDimensionEnum } from '../database/schema/unit-table.ts'

const unitSchema = z.object({
  abbreviation: z.string(),
  code: z.string(),
  dimension: z.enum(unitDimensionEnum.enumValues),
  label: z.string(),
}).meta({ id: 'Unit' })

const unitPageSchema = createPageSchema('UnitPage', unitSchema)

type UnitPage = z.output<typeof unitPageSchema>

export { unitPageSchema }
export type { UnitPage }
