import { useCookingProgress } from './use-cooking-progress'
import { useRecipeFinish } from './use-recipe-finish'

import type { VersionedRecipe } from '@/services/api/versioned-recipe'

import type { useReviews } from './use-reviews'

type Cooked = Pick<ReturnType<typeof useReviews>, 'review' | 'reviews'> & {

  /** Those a new cooking session opens with. */
  servings: number | undefined;
}

/**
 * Cooking the recipe for `servings`: its progress, and its end, which asks for a review and takes from the stock what
 * was used.
 */
export const useCooking = (recipeId: string, versioned: VersionedRecipe | undefined, { review, reviews, servings }: Cooked) => {
  const progress = useCookingProgress(recipeId, versioned, servings)
  const finishing = useRecipeFinish(recipeId, {
    onFinished: progress.finish,
    onReview: review,
    review: { remark: reviews?.remark, value: reviews?.value },
  })

  return { ...progress, finishing, toast: progress.toast ?? finishing.toast }
}
