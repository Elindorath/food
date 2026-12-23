import * as z from 'zod'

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

type Diet = z.output<typeof dietSchema>

// Query parameters that leave out the recipes the food preferences of the user exclude.
const foodPreferenceParameters = {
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
}

// Highest diet rank of the ingredients each diet accepts: 0 vegan, 1 vegetarian, 2 pescatarian.
const MAX_DIET_RANK: { [D in Diet]: number } = { PESCATARIAN: 2, VEGAN: 0, VEGETARIAN: 1 }

const maxDietRankOf = (diet: Diet | undefined) => {
  return diet === undefined ? undefined : MAX_DIET_RANK[diet]
}

export { asList, foodPreferenceParameters, ingredientIdListSchema, MAX_INGREDIENT_IDS, maxDietRankOf, sortedUnique }
export type { Diet }
