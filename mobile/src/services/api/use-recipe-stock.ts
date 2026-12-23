import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiNow } from './api-now'
import { getRecipeStockQueryOptions } from './gen/hooks/useGetRecipeStock'
import { setShoppingRecipeNeedsMutationOptions } from './gen/hooks/useSetShoppingRecipeNeeds'
import { missingItems } from './to-ingredient-stock'
import { refreshShoppingLists } from './use-shopping-list'

/**
 * What the stock holds of the recipe's ingredients for `servings`, read while `isShown`, and the writing of what it
 * lacks to the shopping list. The last overview stays shown while the next servings are read.
 */
export const useRecipeStock = (recipeId: string, servings: number | undefined, isShown: boolean) => {
  const queryClient = useQueryClient()
  const stock = useQuery({
    ...getRecipeStockQueryOptions({ path: { recipeId }, query: { servings: servings ?? 1 } }),
    enabled: isShown && servings !== undefined,
    placeholderData: keepPreviousData,
  })
  const adding = useMutation({
    ...setShoppingRecipeNeedsMutationOptions(),
    onSettled: async () => {
      await refreshShoppingLists(queryClient)
    },
  })

  return {
    /** How many ingredients the last write added. */
    addedCount: adding.isSuccess ? adding.variables.body.items.length : undefined,

    addError: adding.error,
    dismiss: adding.reset,
    isAdding: adding.isPending,
    items: isShown ? stock.data?.items : undefined,
    addMissing: () => {
      const items = missingItems(stock.data?.items ?? []).map(({ ingredientId, missing, unitCode }) => {
        return { ingredientId, quantity: missing, unitCode }
      })

      adding.mutate({ body: { recipeId, changedAt: apiNow(), items } })
    },
  }
}
