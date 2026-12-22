import { minutesToIsoDuration } from '@/utils/durations'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

import type { RecipePatch } from './gen/types/RecipePatch'

/** The whole form as the body of `PATCH /recipes/{id}`: a value left empty is sent as `null`, since a member left out is kept. */
export function toRecipePatch(formData: RecipeFormData): RecipePatch {
  return {
    cookDuration: minutesToIsoDuration(formData.cookingTime) ?? null,
    description: formData.description ?? null,
    difficulty: formData.difficulty,
    dishTypeCode: formData.dishTypeCode,
    ingredients: formData.ingredients.map(({ ingredientId, quantity, unitCode }) => {
      return { ingredientId, quantity, unitCode }
    }),
    prepDuration: minutesToIsoDuration(formData.preparationTime) ?? null,
    servings: formData.servings,
    steps: formData.steps.map((step) => {
      return { duration: minutesToIsoDuration(step.duration), instruction: step.instruction }
    }),
    title: formData.title,
  }
}
