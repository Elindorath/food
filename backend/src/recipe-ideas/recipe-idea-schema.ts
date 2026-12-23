import * as z from 'zod'

import { plainDateSchema } from '../common/zod/plain-date-schema.ts'
import { foodPreferenceParameters } from '../recipes/food-preference-schema.ts'
import { recipeSummarySchema } from '../recipes/recipe-summary-schema.ts'

/** Recipe ideas, at most. */
const IDEA_LIMIT = 10

const recipeIdeaQuerySchema = z.object({
  ...foodPreferenceParameters,
  today: plainDateSchema.meta({ description: 'Local date of the caller, which the planned meals and the best-before dates are compared to.' }),
})

const recipeIdeasSchema = z.object({
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  items: z.array(recipeSummarySchema)
    .max(IDEA_LIMIT)
    .meta({ description: `Best ideas first, ${IDEA_LIMIT} at most.` }),
}).meta({ id: 'RecipeIdeas' })

type RecipeIdeaQuery = z.output<typeof recipeIdeaQuerySchema>
type RecipeIdeas = z.output<typeof recipeIdeasSchema>

export { IDEA_LIMIT, recipeIdeaQuerySchema, recipeIdeasSchema }
export type { RecipeIdeaQuery, RecipeIdeas }
