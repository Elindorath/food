import { minutesToIsoDuration } from '@/utils/durations'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

import type { CreateRecipe } from './gen/types/CreateRecipe'

/** The body of `POST /recipes` for the form's formData, whose photo was sent before. The API takes only existing ingredients. */
export function toCreateRecipe(formData: RecipeFormData, id: string): CreateRecipe {
  return {
    id,
    photoId: formData.photo?.id,
    cookDuration: minutesToIsoDuration(formData.cookingTime),
    description: formData.description,
    difficulty: formData.difficulty,
    dishTypeCode: formData.dishTypeCode,
    ingredients: formData.ingredients.map(({ ingredientId, quantity, unitCode }) => {
      return { ingredientId, quantity, unitCode }
    }),
    prepDuration: minutesToIsoDuration(formData.preparationTime),
    servings: formData.servings,
    steps: formData.steps.map((step) => {
      return { duration: minutesToIsoDuration(step.duration), instruction: step.instruction }
    }),
    title: formData.title,
  }
}
