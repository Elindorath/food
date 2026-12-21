import { useMutation, useQueryClient } from '@tanstack/react-query'

import { deleteRecipeMutationOptions } from './gen/hooks/useDeleteRecipe'
import { listMyRecipesQueryKey } from './gen/hooks/useListMyRecipes'
import { recipeSearchesKey } from './use-recipe-search'

/** Deletes a recipe, then refreshes the list of recipes and the searches. */
export const useRecipeDeletion = (recipeId: string, onDeleted: () => void) => {
  const queryClient = useQueryClient()
  const recipeDeletion = useMutation({
    ...deleteRecipeMutationOptions(),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listMyRecipesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: recipeSearchesKey }),
      ])
      onDeleted()
    },
  })

  return {
    error: recipeDeletion.error,
    delete: () => {
      recipeDeletion.mutate({ path: { id: recipeId } })
    },
    dismissError: () => {
      recipeDeletion.reset()
    },
  }
}
