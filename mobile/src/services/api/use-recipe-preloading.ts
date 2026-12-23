import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { allDishTypesQueryOptions } from './use-dish-types'
import { ingredientsQueryOptions } from './use-ingredient-names'
import { allUnitsQueryOptions } from './use-units'
import { ingredientIdsOf, versionedRecipeQueryOptions } from './versioned-recipe'

import type { QueryClient } from '@tanstack/react-query'

/** Reads what the recipe needs to open offline, unless the cache holds it already. */
const preloadRecipe = async (queryClient: QueryClient, recipeId: string) => {
  const { recipe } = await queryClient.query({ ...versionedRecipeQueryOptions(recipeId), staleTime: 'static' })
  const ingredientIds = ingredientIdsOf(recipe)

  if (ingredientIds.length > 0) {
    await queryClient.query({ ...ingredientsQueryOptions(ingredientIds), staleTime: 'static' })
  }
}

/** Reads the recipes and the units and dish types they name; one that fails is read again when it opens. */
const preloadRecipes = async (queryClient: QueryClient, recipeIds: string[]) => {
  await Promise.allSettled([
    queryClient.query({ ...allUnitsQueryOptions, staleTime: 'static' }),
    queryClient.query({ ...allDishTypesQueryOptions, staleTime: 'static' }),
    ...recipeIds.map(async (recipeId) => {
      return preloadRecipe(queryClient, recipeId)
    }),
  ])
}

/** Keeps the listed recipes on the device, so that each opens offline without having been opened before. */
const useRecipePreloading = (recipes: ReadonlyArray<{ id: string; }> | undefined) => {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (recipes !== undefined && recipes.length > 0) {
      void preloadRecipes(queryClient, recipes.map(({ id }) => {
        return id
      }))
    }
  }, [queryClient, recipes])
}

export { useRecipePreloading }
