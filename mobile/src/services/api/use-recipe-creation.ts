import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { createRecipeMutationOptions } from './gen/hooks/useCreateRecipe'
import { listMyRecipesQueryKey } from './gen/hooks/useListMyRecipes'
import { generateId } from './generate-id'
import { toCreateRecipe } from './to-create-recipe'
import { recipeSearchesKey } from './use-recipe-search'

import type { RecipeFormData } from '@/components/recipe/recipe-form'

/** Creates the recipe of a form, then refreshes the list of recipes and the searches. */
export const useRecipeCreation = (onCreated: () => void) => {
  const queryClient = useQueryClient()
  // Drawn once: sending the form again after a failure reuses it, so the API creates the recipe once.
  const [id] = useState(generateId)
  const recipeCreation = useMutation({
    ...createRecipeMutationOptions(),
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
      recipeCreation.mutate({ body: toCreateRecipe(formData, id) })
    },
  }
}
