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

const createRecipeSchema = z.strictObject({
  id: clientIdSchema.optional(),
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  categoryIds: z.array(z.uuid()).max(MAX_CATEGORIES)
    .superRefine(rejectRepeats((id) => {
      return id
    }, (index) => {
      return [index]
    }, 'Category already listed')),
  cookDuration: durationSchema.nullish(),
  // An empty description is no description.
  description: descriptionSchema.nullish().transform((value) => {
    return value === '' ? undefined : (value ?? undefined)
  }),
  difficulty: difficultySchema,
  // In the order shown; an ingredient appears once.
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  ingredients: z.array(ingredientLineSchema).max(MAX_INGREDIENTS)
    .superRefine(rejectRepeats((line) => {
      return line.ingredientId
    }, (index) => {
      return [index, 'ingredientId']
    }, 'Ingredient already listed')),
  prepDuration: durationSchema.nullish(),
  servings: z.int().min(1)
    .max(MAX_SERVINGS),
  // In the order to follow.
  // eslint-disable-next-line zod/prefer-tuple-over-array-length -- A maximum, not a fixed length.
  steps: z.array(stepSchema).max(MAX_STEPS),
  title: z.string().trim()
    .min(1)
    .max(MAX_TITLE_LENGTH),
}).meta({ id: 'CreateRecipe' })

const recipeIngredientSchema = z.object({ ingredientId: z.uuid(), quantity: z.number(), unitCode: z.string() })

const recipeStepSchema = z.object({ duration: z.iso.duration().nullable(), instruction: z.string() })

// A recipe and its components, all covered by its version, which the `ETag` carries.
const recipeSchema = z.object({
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

export { createRecipeSchema, recipeParametersSchema, recipeSchema }
export type { CreateRecipe, Recipe, RecipeParameters }
