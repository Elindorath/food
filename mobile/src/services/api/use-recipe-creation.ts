import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { createRecipe } from './gen/clients/createRecipe'
import { listMyRecipesQueryKey } from './gen/hooks/useListMyRecipes'
import { generateId } from './generate-id'
import { sendPhoto } from './send-photo'
import { toCreateRecipe } from './to-create-recipe'
import { recipeSearchesKey } from './use-recipe-search'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

/** Sends the photo of a form, creates its recipe, then refreshes the list of recipes and the searches. */
export const useRecipeCreation = (onCreated: () => void) => {
  const queryClient = useQueryClient()
  // Drawn once: sending the form again after a failure reuses it, so the API creates the recipe once.
  const [id] = useState(generateId)
  const recipeCreation = useMutation({
    mutationFn: async (formData: RecipeFormData) => {
      if (formData.photo !== undefined) {
        await sendPhoto(formData.photo)
      }

      await createRecipe({ body: toCreateRecipe(formData, id) })
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listMyRecipesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: recipeSearchesKey }),
      ])
      onCreated()
    },
  })

  return {
    error: recipeCreation.error,
    isPending: recipeCreation.isPending,
    create: (formData: RecipeFormData) => {
      recipeCreation.mutate(formData)
    },
  }
}
