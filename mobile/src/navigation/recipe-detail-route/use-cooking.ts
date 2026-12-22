import { useCookingProgress } from './use-cooking-progress'
import { useRecipeFinish } from './use-recipe-finish'

import type { VersionedRecipe } from '@/services/api/versioned-recipe'

import type { useReviews } from './use-reviews'

/** Cooking the recipe: its progress, and its end, which asks for a review and takes from the stock what was used. */
export const useCooking = (recipeId: string, versioned: VersionedRecipe | undefined, { review, reviews }: Pick<ReturnType<typeof useReviews>, 'review' | 'reviews'>) => {
  const progress = useCookingProgress(recipeId, versioned)
  const finishing = useRecipeFinish(recipeId, {
    onFinished: progress.finish,
    onReview: review,
    review: { remark: reviews?.remark, value: reviews?.value },
  })

  return { ...progress, finishing, toast: progress.toast ?? finishing.toast }
}
