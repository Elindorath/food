import * as z from 'zod'

import { createPageSchema } from '../common/zod/pagination-schema.ts'

const MIN_DIFFICULTY = 1
const MAX_DIFFICULTY = 5

const recipeSummarySchema = z.object({
  id: z.uuid(),
  cookDuration: z.iso.duration(),
  difficulty: z.int().min(MIN_DIFFICULTY)
    .max(MAX_DIFFICULTY),
  dishTypeCode: z.string(),
  // Relative to the API, in the small size.
  photoUrl: z.string().nullable(),
  prepDuration: z.iso.duration(),
  // `null` while the recipe has no rating.
  ratingAverage: z.number().nullable(),
  ratingCount: z.int().min(0),
  title: z.string(),
}).meta({ id: 'RecipeSummary' })

const recipeSummaryPageSchema = createPageSchema('RecipeSummaryPage', recipeSummarySchema)

type RecipeSummary = z.output<typeof recipeSummarySchema>
type RecipeSummaryPage = z.output<typeof recipeSummaryPageSchema>

export { recipeSummaryPageSchema, recipeSummarySchema }
export type { RecipeSummary, RecipeSummaryPage }
