import * as z from 'zod'

import { decimalSchema } from '../common/zod/decimal-schema.ts'
import { instantSchema } from '../common/zod/instant-schema.ts'
import { createPageSchema, paginationSchema } from '../common/zod/pagination-schema.ts'
import { ingredientKindEnum } from '../database/schema/ingredient-table.ts'

const MAX_SEARCH_LENGTH = 100
const MAX_NAME_LENGTH = 100
const NUTRITION_SCALE = 1
const ENERGY_PRECISION = 6
const NUTRIENT_PRECISION = 5

// By diet rank: the diet of a recipe is the last of those of its ingredients.
const INGREDIENT_DIETS = ['VEGAN', 'VEGETARIAN', 'PESCATARIAN', 'OMNIVORE'] as const

const ingredientDietSchema = z.enum(INGREDIENT_DIETS).meta({ id: 'IngredientDiet' })
const ingredientKindSchema = z.enum(ingredientKindEnum.enumValues).meta({ id: 'IngredientKind' })
const allergenPresenceSchema = z.enum(['ABSENT', 'PRESENT', 'UNKNOWN']).meta({
  id: 'AllergenPresence',
  description: 'UNKNOWN: the filters leave the ingredient out, as with PRESENT.',
})

const ingredientReviewSchema = z.enum(['ALLERGENS', 'DIET', 'NUTRITION']).meta({
  id: 'IngredientReview',
  description: 'What is unknown: the presence of an allergen, the diet, or one of the nutrition values.',
})

const adminIngredientQuerySchema = paginationSchema.extend({
  aisleCode: z.string().optional(),
  kind: ingredientKindSchema.optional(),
  q: z.string().trim()
    .max(MAX_SEARCH_LENGTH)
    .optional()
    .meta({ description: 'Text the name contains, case and accents ignored. The names that start with it come first.' }),
  toReview: ingredientReviewSchema.optional(),
})

const nutrientSchema = z.number().nullable()

// An ingredient and its components, all covered by its version, which the `ETag` carries.
const adminIngredientSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  // Null for an ingredient not imported.
  sourceFoodId: z.string().nullable(),
  allergens: z.object({ GLUTEN: allergenPresenceSchema, LACTOSE: allergenPresenceSchema }),
  carbs: nutrientSchema,
  // The last change by an administrator, which the imports keep. Null without one.
  curatedAt: instantSchema.nullable(),
  defaultAisleCode: z.string(),
  defaultUnitCode: z.string(),
  // Null when unknown.
  diet: ingredientDietSchema.nullable(),
  fat: nutrientSchema,
  fiber: nutrientSchema,
  // Nutrition values are per 100 g, null when unknown.
  kcal: nutrientSchema,
  kind: ingredientKindSchema.nullable(),
  protein: nutrientSchema,
  unitCodes: z.array(z.string()),
}).meta({ id: 'AdminIngredient' })

const nutritionSchema = (precision: number) => {
  return decimalSchema({ precision, scale: NUTRITION_SCALE }).refine((value) => {
    return !value.isNegative()
  }, 'Must not be negative')
    .nullable()
}

// JSON Merge Patch of an ingredient: a member left out is kept, `null` makes it unknown.
const adminIngredientPatchSchema = z.strictObject({
  name: z.string().trim()
    .min(1)
    .max(MAX_NAME_LENGTH),
  allergens: z.strictObject({ GLUTEN: allergenPresenceSchema, LACTOSE: allergenPresenceSchema }).partial(),
  carbs: nutritionSchema(NUTRIENT_PRECISION),
  defaultAisleCode: z.string(),
  defaultUnitCode: z.string().meta({ description: 'One of `unitCodes`.' }),
  diet: ingredientDietSchema.nullable(),
  fat: nutritionSchema(NUTRIENT_PRECISION),
  fiber: nutritionSchema(NUTRIENT_PRECISION),
  kcal: nutritionSchema(ENERGY_PRECISION),
  kind: ingredientKindSchema.nullable(),
  protein: nutritionSchema(NUTRIENT_PRECISION),
}).partial()
  .meta({ id: 'AdminIngredientPatch' })

const adminIngredientPageSchema = createPageSchema('AdminIngredientPage', adminIngredientSchema)

type AdminIngredient = z.output<typeof adminIngredientSchema>
type AdminIngredientPage = z.output<typeof adminIngredientPageSchema>
type AdminIngredientPatch = z.output<typeof adminIngredientPatchSchema>
type AdminIngredientQuery = z.output<typeof adminIngredientQuerySchema>
type AllergenPresence = z.output<typeof allergenPresenceSchema>

export { adminIngredientPageSchema, adminIngredientPatchSchema, adminIngredientQuerySchema, adminIngredientSchema, INGREDIENT_DIETS }
export type { AdminIngredient, AdminIngredientPage, AdminIngredientPatch, AdminIngredientQuery, AllergenPresence }
