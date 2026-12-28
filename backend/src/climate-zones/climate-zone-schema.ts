import * as z from 'zod'

import { createPageSchema } from '../common/zod/pagination-schema.ts'

const climateZoneSchema = z.object({
  code: z.string(),
  label: z.string(),
}).meta({ id: 'ClimateZone' })

const climateZonePageSchema = createPageSchema('ClimateZonePage', climateZoneSchema)

type ClimateZonePage = z.output<typeof climateZonePageSchema>

export { climateZonePageSchema }
export type { ClimateZonePage }
