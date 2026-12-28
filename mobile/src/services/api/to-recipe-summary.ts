import { isoDurationToMinutes } from '@/utils/durations'

import { toImageUrl } from './to-image-url'

import type { RecipeSummary } from '@/components/recipe/recipe'

import type { RecipeSearchItem } from './gen/types/RecipeSearchItem'
import type { RecipeSummary as ApiRecipeSummary } from './gen/types/RecipeSummary'

/** The recipe of `GET /me/recipes` or of a search, as the collection screens list it. */
export function toRecipeSummary(recipe: ApiRecipeSummary & Partial<Pick<RecipeSearchItem, 'missingIngredientCount'>>): RecipeSummary {
  return {
    id: recipe.id,
    cookingTime: isoDurationToMinutes(recipe.cookDuration),
    difficulty: recipe.difficulty,
    dishTypeCode: recipe.dishTypeCode,
    imageUrl: toImageUrl(recipe.photoUrl),
    preparationTime: isoDurationToMinutes(recipe.prepDuration),
    rating: recipe.ratingAverage ?? undefined,
    title: recipe.title,
    ...(typeof recipe.missingIngredientCount === 'number' && { missingIngredientCount: recipe.missingIngredientCount }),
  }
}
