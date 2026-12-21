import * as z from 'zod'

import { createPageSchema } from '../common/zod/pagination-schema.ts'

const aisleKindSchema = z.object({
  code: z.string(),
  label: z.string(),
  // Order of the aisles in the shopping list.
  rank: z.int(),
}).meta({ id: 'AisleKind' })

const aisleKindPageSchema = createPageSchema('AisleKindPage', aisleKindSchema)

type AisleKindPage = z.output<typeof aisleKindPageSchema>

export { aisleKindPageSchema }
export type { AisleKindPage }
