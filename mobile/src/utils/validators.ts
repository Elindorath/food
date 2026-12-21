import * as z from 'zod'

const MAX_DIFFICULTY = 5
const MAX_NAME_LENGTH = 255
const MAX_RATING = 5
const MAX_TAG_NAME_LENGTH = 100
const MAX_TITLE_LENGTH = 255

const DIFFICULTY_RANGE_MESSAGE = `Difficulty must be between 1 and ${MAX_DIFFICULTY}`

const nameSchema = (maxLength: number) => {
  return z.string().min(1, 'Name is required').max(maxLength, 'Name is too long')
}

// Recipe validators
const createRecipeSchema = z.object({
  cookingTime: z.int().min(0, 'Cooking time must be positive'),
  description: z.string().optional(),
  difficulty: z.int().min(1, DIFFICULTY_RANGE_MESSAGE).max(MAX_DIFFICULTY, DIFFICULTY_RANGE_MESSAGE),
  preparationTime: z.int().min(0, 'Preparation time must be positive'),
  rating: z.int().min(1).max(MAX_RATING).optional(),
  servings: z.int().min(1, 'Servings must be at least 1'),
  title: z.string().min(1, 'Title is required').max(MAX_TITLE_LENGTH, 'Title is too long'),
})

type CreateRecipeFormData = z.output<typeof createRecipeSchema>

const updateRecipeSchema = createRecipeSchema.partial()

type UpdateRecipeFormData = z.output<typeof updateRecipeSchema>

// Ingredient validators
const createIngredientSchema = z.object({
  name: nameSchema(MAX_NAME_LENGTH),
})

type CreateIngredientFormData = z.output<typeof createIngredientSchema>

// Tag validators
const createTagSchema = z.object({
  name: nameSchema(MAX_TAG_NAME_LENGTH),
})

type CreateTagFormData = z.output<typeof createTagSchema>

export { createIngredientSchema, createRecipeSchema, createTagSchema, updateRecipeSchema }
export type { CreateIngredientFormData, CreateRecipeFormData, CreateTagFormData, UpdateRecipeFormData }
