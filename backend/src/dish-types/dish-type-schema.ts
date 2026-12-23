import * as z from 'zod'

import { createPageSchema } from '../common/zod/pagination-schema.ts'

const dishTypeSchema = z.object({
  code: z.string(),
  // Relative to the API, as a `photoUrl`.
  imageUrl: z.string().nullable(),
  label: z.string(),
  // Order of meals within a meal plan slot.
  rank: z.int(),
}).meta({ id: 'DishType' })

const dishTypePageSchema = createPageSchema('DishTypePage', dishTypeSchema)

type DishTypePage = z.output<typeof dishTypePageSchema>

export { dishTypePageSchema }
export type { DishTypePage }
