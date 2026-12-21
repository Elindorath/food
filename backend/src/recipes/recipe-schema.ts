import * as z from 'zod'

import { clientIdSchema } from '../common/zod/client-id-schema.ts'
import { decimalSchema } from '../common/zod/decimal-schema.ts'
import { durationSchema } from '../common/zod/duration-schema.ts'

const MIN_DIFFICULTY = 1
const MAX_DIFFICULTY = 5
const MAX_SERVINGS = 100
const MAX_TITLE_LENGTH = 200
const MAX_DESCRIPTION_LENGTH = 5_000
const MAX_INSTRUCTION_LENGTH = 2_000
const MAX_INGREDIENTS = 100
const MAX_STEPS = 100
const MAX_CATEGORIES = 20

// One issue per item whose key an earlier item already has, located at `pathOf(index)` within the array.
const rejectRepeats = <Item>(keyOf: (item: Item) => string, pathOf: (index: number) => PropertyKey[], message: string) => {
  return (items: Item[], context: z.RefinementCtx) => {
    const seen = new Set<string>()

    for (const [index, item] of items.entries()) {
      const key = keyOf(item)

      if (seen.has(key)) {
        context.addIssue({ code: 'custom', message, path: pathOf(index) })
      }

      seen.add(key)
    }
  }
}

const difficultySchema = z.int().min(MIN_DIFFICULTY)
  .max(MAX_DIFFICULTY)

const descriptionSchema = z.string().trim()
  .max(MAX_DESCRIPTION_LENGTH)

// Rounded to the column's two decimals, then still positive.
const quantitySchema = decimalSchema({ precision: 10, scale: 2 }).refine((quantity) => {
  return quantity.isGreaterThan(0)
}, 'Quantity must be greater than 0')

const ingredientLineSchema = z.strictObject({ ingredientId: z.uuid(), quantity: quantitySchema, unitCode: z.string() })

const instructionSchema = z.string().trim()
  .min(1)
  .max(MAX_INSTRUCTION_LENGTH)

const stepSchema = z.strictObject({ duration: durationSchema.nullish(), instruction: instructionSchema })

// eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
const categoryIdsSchema = z.array(z.uuid()).max(MAX_CATEGORIES)
  .superRefine(rejectRepeats((id) => {
    return id
  }, (index) => {
    return [index]
  }, 'Category already listed'))

// In the order shown; an ingredient appears once.
// eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
const ingredientsSchema = z.array(ingredientLineSchema).max(MAX_INGREDIENTS)
  .superRefine(rejectRepeats((line) => {
    return line.ingredientId
  }, (index) => {
    return [index, 'ingredientId']
  }, 'Ingredient already listed'))

const servingsSchema = z.int().min(1)
  .max(MAX_SERVINGS)

// In the order to follow.
// eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
const stepsSchema = z.array(stepSchema).max(MAX_STEPS)

const titleSchema = z.string().trim()
  .min(1)
  .max(MAX_TITLE_LENGTH)

const createRecipeSchema = z.strictObject({
  id: clientIdSchema.optional(),
  categoryIds: categoryIdsSchema,
  cookDuration: durationSchema.nullish(),
  // An empty description is no description.
  description: descriptionSchema.nullish().transform((value) => {
    return value === '' ? undefined : (value ?? undefined)
  }),
  difficulty: difficultySchema,
  ingredients: ingredientsSchema,
  prepDuration: durationSchema.nullish(),
  servings: servingsSchema,
  steps: stepsSchema,
  title: titleSchema,
}).meta({ id: 'CreateRecipe' })

// JSON Merge Patch of a recipe: a member left out is kept, `null` clears it, a list replaces the whole list.
const recipePatchSchema = z.strictObject({
  categoryIds: categoryIdsSchema,
  // `null`: no duration, `PT0S`.
  cookDuration: durationSchema.nullable(),
  // `null` or empty: no description.
  description: descriptionSchema.nullable().transform((value) => {
    return value === '' ? null : value
  }),
  difficulty: difficultySchema,
  ingredients: ingredientsSchema,
  prepDuration: durationSchema.nullable(),
  servings: servingsSchema,
  steps: stepsSchema,
  title: titleSchema,
}).partial()
  .meta({ id: 'RecipePatch' })

const recipeIngredientSchema = z.object({ ingredientId: z.uuid(), quantity: z.number(), unitCode: z.string() })

const recipeStepSchema = z.object({ duration: z.iso.duration().nullable(), instruction: z.string() })

// A recipe and its components, all covered by its version, which the `ETag` carries.
const recipeSchema = z.object({
  // Only the author changes or deletes the recipe.
  authorId: z.uuid(),
  id: z.uuid(),
  categoryIds: z.array(z.uuid()),
  cookDuration: z.iso.duration(),
  description: z.string().nullable(),
  difficulty: difficultySchema,
  ingredients: z.array(recipeIngredientSchema),
  photoUrl: z.string().nullable(),
  prepDuration: z.iso.duration(),
  servings: z.int().min(1),
  steps: z.array(recipeStepSchema),
  title: z.string(),
}).meta({ id: 'Recipe' })

const recipeParametersSchema = z.object({ id: z.uuid() })

type CreateRecipe = z.output<typeof createRecipeSchema>
type Recipe = z.output<typeof recipeSchema>
type RecipeParameters = z.output<typeof recipeParametersSchema>
type RecipePatch = z.output<typeof recipePatchSchema>

export { createRecipeSchema, recipeParametersSchema, recipePatchSchema, recipeSchema }
export type { CreateRecipe, Recipe, RecipeParameters, RecipePatch }
