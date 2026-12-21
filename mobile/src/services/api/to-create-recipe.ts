import { minutesToIsoDuration } from '@/utils/durations'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

import type { CreateRecipe } from './gen/types/CreateRecipe'

/** The body of `POST /recipes` for the form's formData. The API takes no photo and only existing ingredients. */
export function toCreateRecipe(formData: RecipeFormData, id: string): CreateRecipe {
  return {
    id,
    cookDuration: minutesToIsoDuration(formData.cookingTime),
    description: formData.description,
    difficulty: formData.difficulty,
    dishTypeCode: formData.dishTypeCode,
    // The form offers no « Créer » while the API takes no new ingredient: every line has an id.
    ingredients: formData.ingredients.flatMap(({ ingredientId, quantity, unitCode }) => {
      return (
        ingredientId === undefined ? [] : { ingredientId, quantity, unitCode }
      )
    }),
    prepDuration: minutesToIsoDuration(formData.preparationTime),
    servings: formData.servings,
    steps: formData.steps.map((step) => {
      return { duration: minutesToIsoDuration(step.duration), instruction: step.instruction }
    }),
    title: formData.title,
  }
}
