import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiNow } from './api-now'
import { getRecipeRatingQueryOptions } from './gen/hooks/useGetRecipeRating'
import { listMyRecipesQueryKey } from './gen/hooks/useListMyRecipes'
import { setRecipeRatingMutationOptions } from './gen/hooks/useSetRecipeRating'
import { toRatingWrite, toRecipeReviews } from './to-recipe-reviews'
import { planningWeeksKey } from './use-planning-week'
import { recipeSearchesKey } from './use-recipe-search'

import type { ReviewChange } from '@/components/recipe/reviews'

import type { RecipeRating } from './gen/types/RecipeRating'

/**
 * The average rating of a recipe and the review of the user. A review shows as soon as it is sent and comes back undone
 * when the API refuses it; the average follows the answer of the API.
 */
export const useRecipeReviews = (recipeId: string) => {
  const queryClient = useQueryClient()
  const options = getRecipeRatingQueryOptions({ path: { recipeId } })
  const query = useQuery(options)
  const write = useMutation({
    ...setRecipeRatingMutationOptions<RecipeRating | undefined>(),
    onMutate: async ({ body }) => {
      await queryClient.cancelQueries({ queryKey: options.queryKey })

      const previous = queryClient.getQueryData(options.queryKey)

      queryClient.setQueryData(options.queryKey, previous && { ...previous, remark: body.remark, value: body.value })

      return previous
    },
    onError: (_error, _variables, previous) => {
      queryClient.setQueryData(options.queryKey, previous)
    },
    onSuccess: (rating) => {
      queryClient.setQueryData(options.queryKey, rating)
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listMyRecipesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: recipeSearchesKey }),
        queryClient.invalidateQueries({ queryKey: planningWeeksKey }),
      ])
    },
  })

  return {
    error: write.error,
    reviews: query.data && toRecipeReviews(query.data),
    dismissError: () => {
      write.reset()
    },
    review: (change: ReviewChange) => {
      write.mutate({ body: toRatingWrite(change, apiNow()), path: { recipeId } })
    },
  }
}
