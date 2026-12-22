import { useCookingProgress } from './use-cooking-progress'
import { useRecipeFinish } from './use-recipe-finish'

/** Cooking the recipe: its progress, and its end, which takes from the stock what was used. */
export const useCooking = (recipeId: string, etag: string | undefined) => {
  const progress = useCookingProgress(etag)
  const finishing = useRecipeFinish(recipeId, progress.finish)

  return { ...progress, finishing }
}
