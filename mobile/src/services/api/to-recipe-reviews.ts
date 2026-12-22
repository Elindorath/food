import type { RecipeReviews, ReviewChange } from '@/components/recipe/reviews'

import type { RecipeRating } from './gen/types/RecipeRating'
import type { RecipeRatingWrite } from './gen/types/RecipeRatingWrite'

/** A blank remark is sent as none; without a value, the remark goes too. */
function toRatingWrite({ remark, value }: ReviewChange, changedAt: string): RecipeRatingWrite {
  const trimmed = remark?.trim() ?? ''

  return {
    changedAt,
    remark: (value === undefined || trimmed === '') ? null : trimmed,
    value: value ?? null,
  }
}

/** The rating of `GET /me/recipes/{recipeId}/rating`, as the detail shows it. */
function toRecipeReviews(rating: RecipeRating): RecipeReviews {
  return {
    average: rating.ratingAverage ?? undefined,
    count: rating.ratingCount,
    remark: rating.remark ?? undefined,
    value: rating.value ?? undefined,
  }
}

export { toRatingWrite, toRecipeReviews }
