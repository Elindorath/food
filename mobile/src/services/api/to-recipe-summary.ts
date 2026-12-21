import { isoDurationToMinutes } from '@/utils/durations'

import type { RecipeSummary } from '@/components/recipe/recipe'

import type { RecipeSummary as ApiRecipeSummary } from './gen/types/RecipeSummary'

/** The recipe of `GET /me/recipes`, as the collection screens list it. */
export function toRecipeSummary(recipe: ApiRecipeSummary): RecipeSummary {
  return {
    id: recipe.id,
    cookingTime: isoDurationToMinutes(recipe.cookDuration),
    difficulty: recipe.difficulty,
    imageUrl: recipe.photoUrl ?? undefined,
    preparationTime: isoDurationToMinutes(recipe.prepDuration),
    rating: recipe.ratingAverage ?? undefined,
    title: recipe.title,
  }
}
