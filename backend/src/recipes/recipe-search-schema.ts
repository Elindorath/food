import * as z from 'zod'

import { paginationSchema } from '../common/zod/pagination-schema.ts'

import { recipeSummarySchema } from './recipe-summary-schema.ts'

const MAX_SEARCH_LENGTH = 100
const MAX_INGREDIENT_IDS = 20

// eslint-disable-next-line zod/prefer-tuple-over-array-length -- A range of lengths, not a fixed one.
const ingredientIdListSchema = z.array(z.uuid()).min(1)
  .max(MAX_INGREDIENT_IDS)
  // Sorted and without repeats, so that a cursor matches the same list in any order.
  .transform((ids) => {
    return [...new Set(ids)].toSorted((left, right) => {
      return left.localeCompare(right)
    })
  })

const recipeSearchQuerySchema = paginationSchema.extend({
  // A parameter sent once reaches the schema as a string, repeated as an array.
  ingredientIds: z.preprocess((value) => {
    return typeof value === 'string' ? [value] : value
  }, ingredientIdListSchema)
    .optional()
    .meta({
      description: `Ingredients the recipe has at least one of, ${MAX_INGREDIENT_IDS} at most. Repeat the parameter for each id; an unknown id is left out.`,
    }),
  q: z.string().trim()
    .min(1)
    .max(MAX_SEARCH_LENGTH)
    .optional()
    .meta({ description: 'Text the title resembles, or the title or description contains, case and accents ignored.' }),
  sort: z.enum(['DURATION', 'RATING', 'RELEVANCE']).default('RELEVANCE')
    .meta({
      id: 'RecipeSort',
      description: 'RELEVANCE: most of `ingredientIds` first, then fewest missing ingredients, then titles closest to the text. DURATION: shortest preparation and cooking first. RATING: best average rating first, unrated recipes last.',
    }),
}).refine(({ ingredientIds, q }) => {
  return ingredientIds !== undefined || q !== undefined
}, { error: 'A text or ingredients are required', path: ['q'] })

const recipeSearchItemSchema = recipeSummarySchema.extend({
  // Ingredients of the recipe neither among `ingredientIds` nor staples of the user; `null` without `ingredientIds`.
  missingIngredientCount: z.int().min(0)
    .nullable(),
}).meta({ id: 'RecipeSearchItem' })

const recipeSearchPageSchema = z.object({
  items: z.array(recipeSearchItemSchema),
  // `null` on the last page.
  nextCursor: z.string().nullable(),
  // Number of matching recipes, over every page.
  total: z.int().min(0),
}).meta({ id: 'RecipeSearchPage' })

type RecipeSearchPage = z.output<typeof recipeSearchPageSchema>
type RecipeSearchQuery = z.output<typeof recipeSearchQuerySchema>

export { recipeSearchPageSchema, recipeSearchQuerySchema }
export type { RecipeSearchPage, RecipeSearchQuery }
