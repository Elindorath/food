import * as z from 'zod'

import { durationSchema } from '../common/zod/duration-schema.ts'
import { paginationSchema } from '../common/zod/pagination-schema.ts'

import { recipeSummarySchema } from './recipe-summary-schema.ts'

const MAX_SEARCH_LENGTH = 100
const MAX_INGREDIENT_IDS = 20
const MAX_DISH_TYPE_CODES = 20
const MIN_DIFFICULTY = 1
const MAX_DIFFICULTY = 5
const MIN_RATING = 1
const MAX_RATING = 5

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

// eslint-disable-next-line zod/prefer-tuple-over-array-length -- A range of lengths, not a fixed one.
const dishTypeCodeListSchema = z.array(z.string().min(1)).min(1)
  .max(MAX_DISH_TYPE_CODES)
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
  dishTypeCodes: z.preprocess(asList, dishTypeCodeListSchema)
    .optional()
    .meta({ description: `Keeps the recipes of one of the dish types, ${MAX_DISH_TYPE_CODES} at most. Repeat the parameter for each code; an unknown code is left out.` }),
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
  maxDifficulty: z.coerce.number().int()
    .min(MIN_DIFFICULTY)
    .max(MAX_DIFFICULTY)
    .optional()
    .meta({ description: `Keeps the recipes of this difficulty or below, from ${MIN_DIFFICULTY} to ${MAX_DIFFICULTY}.` }),
  maxTotalDuration: durationSchema.optional()
    .meta({ description: 'Keeps the recipes whose preparation and cooking take this ISO 8601 duration or less, e.g. `PT45M`.' }),
  minRating: z.coerce.number().int()
    .min(MIN_RATING)
    .max(MAX_RATING)
    .optional()
    .meta({ description: `Keeps the recipes whose average rating is this value or more, from ${MIN_RATING} to ${MAX_RATING}; unrated recipes are left out.` }),
  q: z.string().trim()
    .min(1)
    .max(MAX_SEARCH_LENGTH)
    .optional()
    .meta({ description: 'Text the title resembles, or the title or description contains, case and accents ignored.' }),
  requiredIngredientIds: z.preprocess(asList, ingredientIdListSchema)
    .optional()
    .meta({ description: `Ingredients the recipe has all of, ${MAX_INGREDIENT_IDS} at most. Repeat the parameter for each id.` }),
  sort: z.enum(['DURATION', 'RATING', 'RELEVANCE']).default('RELEVANCE')
    .meta({
      id: 'RecipeSort',
      description: 'RELEVANCE: most of `ingredientIds` first, then fewest missing ingredients, then titles closest to the text, then by title. DURATION: shortest preparation and cooking first. RATING: best average rating first, unrated recipes last.',
    }),
})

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
