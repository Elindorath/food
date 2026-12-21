import * as z from 'zod'

import { paginationSchema } from '../common/zod/pagination-schema.ts'

import { recipeSummarySchema } from './recipe-summary-schema.ts'

const MAX_SEARCH_LENGTH = 100

const recipeSearchQuerySchema = paginationSchema.extend({
  q: z.string().trim()
    .min(1)
    .max(MAX_SEARCH_LENGTH)
    .meta({ description: 'Text the title resembles, or the title or description contains, case and accents ignored.' }),
  sort: z.enum(['DURATION', 'RATING', 'RELEVANCE']).default('RELEVANCE')
    .meta({
      id: 'RecipeSort',
      description: 'RELEVANCE: titles closest to the text first. DURATION: shortest preparation and cooking first. RATING: best average rating first, unrated recipes last.',
    }),
})

const recipeSearchPageSchema = z.object({
  items: z.array(recipeSummarySchema),
  // `null` on the last page.
  nextCursor: z.string().nullable(),
  // Number of matching recipes, over every page.
  total: z.int().min(0),
}).meta({ id: 'RecipeSearchPage' })

type RecipeSearchPage = z.output<typeof recipeSearchPageSchema>
type RecipeSearchQuery = z.output<typeof recipeSearchQuerySchema>

export { recipeSearchPageSchema, recipeSearchQuerySchema }
export type { RecipeSearchPage, RecipeSearchQuery }
