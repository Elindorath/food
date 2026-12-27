import * as z from 'zod'

import { durationSchema } from '../common/zod/duration-schema.ts'
import { paginationSchema } from '../common/zod/pagination-schema.ts'
import { MONTHS_PER_YEAR } from '../database/season-months.ts'

import { asList, foodPreferenceParameters, ingredientIdListSchema, MAX_INGREDIENT_IDS, sortedUnique } from './food-preference-schema.ts'
import { recipeSummarySchema } from './recipe-summary-schema.ts'

const MAX_SEARCH_LENGTH = 100
const MAX_DISH_TYPE_CODES = 20
const MIN_DIFFICULTY = 1
const MAX_DIFFICULTY = 5
const MIN_RATING = 1
const MAX_RATING = 5
// Metropolitan France.
const DEFAULT_CLIMATE_ZONE_CODE = 'FR'

// eslint-disable-next-line zod/prefer-tuple-over-array-length -- A range of lengths, not a fixed one.
const dishTypeCodeListSchema = z.array(z.string().min(1)).min(1)
  .max(MAX_DISH_TYPE_CODES)
  .transform(sortedUnique)

// eslint-disable-next-line zod/prefer-tuple-over-array-length -- A range of lengths, not a fixed one.
const monthListSchema = z.array(z.coerce.number().int()
  .min(1)
  .max(MONTHS_PER_YEAR)).min(1)
  .max(MONTHS_PER_YEAR)
  .transform((months) => {
    return [...new Set(months)].toSorted((left, right) => {
      return left - right
    })
  })

const recipeSearchQuerySchema = paginationSchema.extend({
  climateZoneCode: z.string().min(1)
    .optional()
    .meta({ description: `Climate zone whose seasons \`seasonMonths\` refers to, \`${DEFAULT_CLIMATE_ZONE_CODE}\` by default. No ingredient is seasonal in an unknown zone.` }),
  diet: foodPreferenceParameters.diet,
  dishTypeCodes: z.preprocess(asList, dishTypeCodeListSchema)
    .optional()
    .meta({ description: `Keeps the recipes of one of the dish types, ${MAX_DISH_TYPE_CODES} at most. Repeat the parameter for each code; an unknown code is left out.` }),
  excludedAllergens: foodPreferenceParameters.excludedAllergens,
  excludedIngredientIds: foodPreferenceParameters.excludedIngredientIds,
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
  seasonMatch: z.enum(['IN_SEASON', 'NOT_OUT_OF_SEASON'])
    .optional()
    .meta({
      id: 'SeasonMatch',
      description: 'Recipes `seasonMonths` keeps among those without any seasonal ingredient. IN_SEASON, the default: none. NOT_OUT_OF_SEASON: all of them.',
    }),
  seasonMonths: z.preprocess(asList, monthListSchema)
    .optional()
    .meta({ description: `Keeps the recipes whose seasonal ingredients are all in season together in one of the months, from 1 to ${MONTHS_PER_YEAR}. Repeat the parameter for each month.` }),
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

type RecipeSearchPage = z.output<typeof recipeSearchPageSchema>
type RecipeSearchQuery = z.output<typeof recipeSearchQuerySchema>

export { DEFAULT_CLIMATE_ZONE_CODE, recipeSearchPageSchema, recipeSearchQuerySchema }
export type { RecipeSearchPage, RecipeSearchQuery }
