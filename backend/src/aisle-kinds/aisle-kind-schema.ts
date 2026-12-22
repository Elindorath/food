import * as z from 'zod'

import { createPageSchema } from '../common/zod/pagination-schema.ts'

const aisleKindSchema = z.object({
  code: z.string(),
  // Where its items are usually put away; null when they have no usual place.
  defaultStorageLocationCode: z.string().nullable(),
  label: z.string(),
  // Order of the aisles in the shopping list.
  rank: z.int(),
}).meta({ id: 'AisleKind' })

const aisleKindPageSchema = createPageSchema('AisleKindPage', aisleKindSchema)

type AisleKindPage = z.output<typeof aisleKindPageSchema>

export { aisleKindPageSchema }
export type { AisleKindPage }
