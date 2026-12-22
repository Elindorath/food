import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { createIngredientMutationOptions } from './gen/hooks/useCreateIngredient'
import { listIngredientsQueryKey } from './gen/hooks/useListIngredients'
import { generateId } from './generate-id'
import { toCreateIngredient } from './to-create-ingredient'

import type { CompleteIngredientValues } from '@/components/ingredient/new-ingredient'

import type { Ingredient } from './gen/types/Ingredient'

/**
 * Creates the ingredient of the sheet, then refreshes the ingredient searches.
 * The API answers the ingredient that already has the name, which `onCreated` receives as well.
 */
export const useIngredientCreation = (onCreated: (ingredient: Ingredient) => void) => {
  const queryClient = useQueryClient()
  // Kept until a creation succeeds: sending again after a failure creates the ingredient once.
  const [id, setId] = useState(generateId)
  const creation = useMutation({
    ...createIngredientMutationOptions(),
    onSuccess: async (ingredient) => {
      setId(generateId())
      await queryClient.invalidateQueries({ queryKey: listIngredientsQueryKey() })
      onCreated(ingredient)
    },
  })

  return {
    error: creation.error,
    isPending: creation.isPending,
    reset: creation.reset,
    create: (values: CompleteIngredientValues) => {
      creation.mutate({ body: toCreateIngredient(values, id) })
    },
  }
}
