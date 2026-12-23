import { isoDurationToMinutes } from '@/utils/durations'

import { toImageUrl } from './to-image-url'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

import type { Recipe } from './gen/types/Recipe'

/** The form of a recipe; `ingredientNames` and `ingredientUnits` hold the name and the units of each of its ingredients, by id. */
export function toRecipeFormData(recipe: Recipe, ingredientNames: ReadonlyMap<string, string>, ingredientUnits?: ReadonlyMap<string, string[]>): RecipeFormData {
  return {
    cookingTime: minutesOf(recipe.cookDuration),
    description: recipe.description ?? undefined,
    difficulty: recipe.difficulty,
    dishTypeCode: recipe.dishTypeCode,
    ingredients: recipe.ingredients.map(({ ingredientId, quantity, unitCode }) => {
      return { ingredientId, name: ingredientNames.get(ingredientId) ?? '', quantity, unitCode, unitCodes: ingredientUnits?.get(ingredientId) }
    }),
    photo: toPhoto(recipe),
    preparationTime: minutesOf(recipe.prepDuration),
    servings: recipe.servings,
    steps: recipe.steps.map(({ duration, instruction }) => {
      return { duration: duration === null ? undefined : minutesOf(duration), instruction }
    }),
    title: recipe.title,
  }
}

/** `PT0S` and a duration under half a minute are no time, as the form leaves them empty. */
const minutesOf = (duration: string) => {
  const minutes = isoDurationToMinutes(duration)

  return minutes === 0 ? undefined : minutes
}

const toPhoto = ({ photoId, photoUrl }: Recipe) => {
  const uri = toImageUrl(photoUrl)

  return (photoId === null || uri === undefined) ? undefined : { id: photoId, uri }
}
