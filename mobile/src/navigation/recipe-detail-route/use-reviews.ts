import { useLingui } from '@lingui/react/macro'

import { isRetryable } from '@/services/api/is-retryable'
import { useRecipeReviews } from '@/services/api/use-recipe-reviews'

import type { ScreenToast } from '@/components/floating-toast'

/** The reviews of the recipe, and the Toast that says why a review was not saved. */
export const useReviews = (recipeId: string) => {
  const { t } = useLingui()
  const reviews = useRecipeReviews(recipeId)
  const toast: ScreenToast | undefined = reviews.error === null
    ? undefined
    : {
        message: isRetryable(reviews.error)
          ? t`L'avis n'a pas pu être enregistré. Vérifiez la connexion et réessayez.`
          : t`L'avis n'a pas pu être enregistré.`,
        variant: 'error',
      }

  return { ...reviews, toast }
}
