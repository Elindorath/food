import { useMutation, useQueryClient } from '@tanstack/react-query'

import { ResponseError } from './gen/.kubb/client'
import { updateRecipe } from './gen/clients/updateRecipe'
import { listMyRecipesQueryKey } from './gen/hooks/useListMyRecipes'
import { refreshShoppingLists } from './shopping-lists'
import { toRecipePatch } from './to-recipe-patch'
import { planningWeeksKey } from './use-planning-week'
import { recipeSearchesKey } from './use-recipe-search'
import { requireEtag, versionedRecipeQueryOptions } from './versioned-recipe'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

import type { RecipePatch } from './gen/types/RecipePatch'

type Update = {
  patch: RecipePatch;

  /** Version the patch applies to; the latest one if left out. */
  etag?: string;
}

const HTTP_PRECONDITION_FAILED = 412

/**
 * Sends a form as a patch of the version it was opened at, then refreshes the recipe, the list of recipes, the searches and the planning.
 * A 412 means the recipe changed since: the caller chooses between keeping its version and showing the latest one.
 */
export const useRecipeUpdate = (recipeId: string, onUpdated: () => void) => {
  const queryClient = useQueryClient()
  const { queryKey } = versionedRecipeQueryOptions(recipeId)

  const latestEtag = async () => {
    const latest = await queryClient.query({ ...versionedRecipeQueryOptions(recipeId), networkMode: 'always', staleTime: 0 })

    return latest.etag
  }

  const recipeUpdate = useMutation({
    mutationFn: async ({ etag, patch }: Update) => {
      const version = etag ?? await latestEtag()
      const { data: recipe, headers } = await updateRecipe({ body: patch, headers: { 'If-Match': version }, path: { id: recipeId } })

      return { etag: requireEtag(headers.get('ETag')), recipe }
    },
    onSuccess: async (versioned) => {
      queryClient.setQueryData(queryKey, versioned)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listMyRecipesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: recipeSearchesKey }),
        queryClient.invalidateQueries({ queryKey: planningWeeksKey }),
        refreshShoppingLists(queryClient),
      ])
      onUpdated()
    },
  })
  const isConflict = ResponseError.is(recipeUpdate.error) && recipeUpdate.error.status === HTTP_PRECONDITION_FAILED

  return {

    error: isConflict ? null : recipeUpdate.error,
    isConflict,
    isPending: recipeUpdate.isPending,

    /** Closes the conflict and keeps the form as it is. */
    dismissConflict: () => {
      recipeUpdate.reset()
    },

    /** Sends the patch of the conflict again, over the latest version. */
    keepMine: () => {
      if (recipeUpdate.variables !== undefined) {
        recipeUpdate.mutate({ patch: recipeUpdate.variables.patch })
      }
    },

    /** Drops the patch of the conflict and reads the latest version. */
    showLatest: async () => {
      recipeUpdate.reset()
      await queryClient.invalidateQueries({ queryKey })
    },
    update: (formData: RecipeFormData, etag: string) => {
      recipeUpdate.mutate({ etag, patch: toRecipePatch(formData) })
    },
  }
}
