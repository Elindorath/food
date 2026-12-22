import * as z from 'zod'

import { instantSchema, parseInstant } from '../common/zod/instant-schema.ts'
import { createPageSchema } from '../common/zod/pagination-schema.ts'

// Always considered present: never on the shopping list.
const stapleSchema = z.object({
  ingredientId: z.uuid(),
  name: z.string(),
}).meta({ id: 'Staple' })

const staplePageSchema = createPageSchema('StaplePage', stapleSchema)

// `changedAt`, the client time of the change, decides between concurrent changes.
const ingredientStapleSchema = z.strictObject({
  changedAt: instantSchema.transform(parseInstant),
  staple: z.boolean(),
}).meta({ id: 'IngredientStaple' })

const ingredientPreferenceParametersSchema = z.object({ ingredientId: z.uuid() })

type IngredientPreferenceParameters = z.output<typeof ingredientPreferenceParametersSchema>
type IngredientStaple = z.output<typeof ingredientStapleSchema>
type StaplePage = z.output<typeof staplePageSchema>

export { ingredientPreferenceParametersSchema, ingredientStapleSchema, staplePageSchema }
export type { IngredientPreferenceParameters, IngredientStaple, StaplePage }
