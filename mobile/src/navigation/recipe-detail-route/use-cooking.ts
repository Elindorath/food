import { useCookingProgress } from './use-cooking-progress'
import { useRecipeFinish } from './use-recipe-finish'

import type { VersionedRecipe } from '@/services/api/versioned-recipe'

/** Cooking the recipe: its progress, and its end, which takes from the stock what was used. */
export const useCooking = (recipeId: string, versioned: VersionedRecipe | undefined) => {
  const progress = useCookingProgress(recipeId, versioned)
  const finishing = useRecipeFinish(recipeId, progress.finish)

  return { ...progress, finishing }
}
