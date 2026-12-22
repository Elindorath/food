import * as z from 'zod'

import { createPageSchema, paginationSchema } from '../common/zod/pagination-schema.ts'

const MAX_SEARCH_LENGTH = 100
const MAX_IDS = 100

// eslint-disable-next-line zod/prefer-tuple-over-array-length -- A range of lengths, not a fixed one.
const idListSchema = z.array(z.uuid()).min(1)
  .max(MAX_IDS)

const ingredientQuerySchema = paginationSchema.extend({
  // A parameter sent once reaches the schema as a string, repeated as an array.
  ids: z.preprocess((value) => {
    return typeof value === 'string' ? [value] : value
  }, idListSchema)
    .optional()
    .meta({ description: `Only these ingredients, ${MAX_IDS} at most. Repeat the parameter for each id; an unknown id is left out.` }),
  q: z.string().trim()
    .max(MAX_SEARCH_LENGTH)
    .optional()
    .meta({ description: 'Text the name contains, case and accents ignored. The names that start with it come first.' }),
})

const ingredientSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  defaultAisleCode: z.string(),
  defaultUnitCode: z.string(),
}).meta({ id: 'Ingredient' })

const ingredientPageSchema = createPageSchema('IngredientPage', ingredientSchema)

type IngredientPage = z.output<typeof ingredientPageSchema>
type IngredientQuery = z.output<typeof ingredientQuerySchema>

export { ingredientPageSchema, ingredientQuerySchema }
export type { IngredientPage, IngredientQuery }
