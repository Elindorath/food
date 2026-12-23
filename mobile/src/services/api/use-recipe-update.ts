import { useMutation, useQueryClient } from '@tanstack/react-query'

import { ResponseError } from './gen/.kubb/client'
import { updateRecipe } from './gen/clients/updateRecipe'
import { listMyRecipesQueryKey } from './gen/hooks/useListMyRecipes'
import { sendPhoto } from './send-photo'
import { refreshShoppingLists } from './shopping-lists'
import { toRecipePatch } from './to-recipe-patch'
import { planningWeeksKey } from './use-planning-week'
import { recipeSearchesKey } from './use-recipe-search'
import { requireEtag, versionedRecipeQueryOptions } from './versioned-recipe'

import type { QueryClient } from '@tanstack/react-query'

import type { RecipeFormData, RecipeFormPhoto } from '@/components/recipe/recipe-form'

import type { RecipePatch } from './gen/types/RecipePatch'

/** The recipe as the form showed it when it opened. */
type OpenedRecipe = {
  etag: string;
  initialValues: RecipeFormData;
}

type Update = {
  patch: RecipePatch;

  /** Version the patch applies to; the latest one if left out. */
  etag?: string;

  /** Sent before the patch that takes it. */
  pickedPhoto?: RecipeFormPhoto;
}

const HTTP_PRECONDITION_FAILED = 412

/**
 * Sends the photo picked in a form, then the form as a patch of the version it was opened at.
 * Refreshes the recipe, the list of recipes, the searches and the planning.
 * A 412 means the recipe changed since: the caller chooses between keeping its version and showing the latest one.
 */
export const useRecipeUpdate = (recipeId: string, onUpdated: () => void) => {
  const queryClient = useQueryClient()
  const { queryKey } = versionedRecipeQueryOptions(recipeId)

  const recipeUpdate = useMutation({
    mutationFn: async ({ etag, patch, pickedPhoto }: Update) => {
      if (pickedPhoto !== undefined) {
        await sendPhoto(pickedPhoto)
      }

      return patchRecipe(recipeId, patch, etag ?? await readLatestEtag(queryClient, recipeId))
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
    update: (formData: RecipeFormData, { etag, initialValues }: OpenedRecipe) => {
      const openedPhotoId = initialValues.photo?.id

      recipeUpdate.mutate({
        etag,
        patch: toRecipePatch(formData, openedPhotoId),
        pickedPhoto: formData.photo?.id === openedPhotoId ? undefined : formData.photo,
      })
    },
  }
}

const patchRecipe = async (id: string, patch: RecipePatch, etag: string) => {
  const { data: recipe, headers } = await updateRecipe({ body: patch, headers: { 'If-Match': etag }, path: { id } })

  return { etag: requireEtag(headers.get('ETag')), recipe }
}

const readLatestEtag = async (queryClient: QueryClient, id: string) => {
  const latest = await queryClient.query({ ...versionedRecipeQueryOptions(id), networkMode: 'always', staleTime: 0 })

  return latest.etag
}
