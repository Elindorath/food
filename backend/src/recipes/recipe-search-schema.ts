import * as z from 'zod'

import { paginationSchema } from '../common/zod/pagination-schema.ts'

import { recipeSummarySchema } from './recipe-summary-schema.ts'

const MAX_SEARCH_LENGTH = 100
const MAX_INGREDIENT_IDS = 20

// A parameter sent once reaches the schema as a string, repeated as an array.
const asList = (value: unknown) => {
  return typeof value === 'string' ? [value] : value
}

// Sorted and without repeats, so that a cursor matches the same list in any order.
const sortedUnique = <Value extends string>(values: Value[]) => {
  return [...new Set(values)].toSorted((left, right) => {
    return left.localeCompare(right)
  })
}

// eslint-disable-next-line zod/prefer-tuple-over-array-length -- A range of lengths, not a fixed one.
const ingredientIdListSchema = z.array(z.uuid()).min(1)
  .max(MAX_INGREDIENT_IDS)
  .transform(sortedUnique)

const allergenCodeSchema = z.enum(['GLUTEN', 'LACTOSE']).meta({ id: 'AllergenCode' })

const dietSchema = z.enum(['VEGAN', 'VEGETARIAN', 'PESCATARIAN']).meta({
  id: 'Diet',
  description: 'VEGAN keeps the vegan recipes; VEGETARIAN the vegetarian ones, vegan included; PESCATARIAN the vegetarian ones and those with fish.',
})

const recipeSearchQuerySchema = paginationSchema.extend({
  diet: dietSchema.optional().meta({
    description: 'Keeps the recipes all of whose ingredients suit the diet; an ingredient of unknown diet suits none.',
  }),
  excludedAllergens: z.preprocess(asList, z.tuple([allergenCodeSchema], allergenCodeSchema)
    .transform(sortedUnique))
    .optional()
    .meta({ description: 'Leaves out the recipes with an ingredient known to contain one of the allergens. Repeat the parameter for each code.' }),
  excludedIngredientIds: z.preprocess(asList, ingredientIdListSchema)
    .optional()
    .meta({ description: `Leaves out the recipes with one of the ingredients, ${MAX_INGREDIENT_IDS} at most. Repeat the parameter for each id.` }),
  ingredientIds: z.preprocess(asList, ingredientIdListSchema)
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

type AllergenCode = z.output<typeof allergenCodeSchema>
type Diet = z.output<typeof dietSchema>
type RecipeSearchPage = z.output<typeof recipeSearchPageSchema>
type RecipeSearchQuery = z.output<typeof recipeSearchQuerySchema>

export { recipeSearchPageSchema, recipeSearchQuerySchema }
export type { AllergenCode, Diet, RecipeSearchPage, RecipeSearchQuery }
