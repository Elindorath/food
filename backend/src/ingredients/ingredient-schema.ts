import * as z from 'zod'

import { clientIdSchema } from '../common/zod/client-id-schema.ts'
import { createPageSchema, paginationSchema } from '../common/zod/pagination-schema.ts'
import { unitDimensionEnum } from '../database/schema/unit-table.ts'

const MAX_SEARCH_LENGTH = 100
const MAX_IDS = 100
const MAX_NAME_LENGTH = 100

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
  unitCodes: z.array(z.string()).meta({ description: 'The units the ingredient is measured in, by code.' }),
}).meta({ id: 'Ingredient' })

const createIngredientSchema = z.strictObject({
  id: clientIdSchema.optional(),
  name: z.string().trim()
    .min(1)
    .max(MAX_NAME_LENGTH),
  defaultAisleCode: z.string(),
  defaultUnitCode: z.string().meta({ description: 'A unit of one of `measures`.' }),
  measures: z.tuple([z.enum(unitDimensionEnum.enumValues)], z.enum(unitDimensionEnum.enumValues))
    .refine((measures) => {
      const unique = new Set(measures)

      return unique.size === measures.length
    }, 'Each measure once')
    .meta({ description: 'How the ingredient is measured: it takes every unit of these dimensions.' }),
}).meta({ id: 'CreateIngredient' })

const ingredientPageSchema = createPageSchema('IngredientPage', ingredientSchema)

type CreateIngredient = z.output<typeof createIngredientSchema>
type Ingredient = z.output<typeof ingredientSchema>
type IngredientPage = z.output<typeof ingredientPageSchema>
type IngredientQuery = z.output<typeof ingredientQuerySchema>

export { createIngredientSchema, ingredientPageSchema, ingredientQuerySchema, ingredientSchema }
export type { CreateIngredient, Ingredient, IngredientPage, IngredientQuery }
