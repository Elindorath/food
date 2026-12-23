import { useMutation, useQueryClient } from '@tanstack/react-query'

import { apiNow } from './api-now'
import { cancelStockConsumptionMutationOptions } from './gen/hooks/useCancelStockConsumption'
import { createStockConsumptionMutationOptions } from './gen/hooks/useCreateStockConsumption'
import { getRecipeStockQueryOptions } from './gen/hooks/useGetRecipeStock'
import { generateId } from './generate-id'
import { refreshShoppingLists } from './shopping-lists'
import { toConsumedItems, toUsedIngredient } from './to-used-ingredient'
import { stockKey } from './use-stock'
import { useUnits } from './use-units'

import type { UsedIngredient } from '@/components/recipe/finished-recipe'

/** Reads what cooking the recipe takes from the stock, takes it, and gives it back; each write reads the stock and the shopping lists again. */
export const useStockConsumption = (recipeId: string) => {
  const queryClient = useQueryClient()
  const units = useUnits()

  const refresh = async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: stockKey }), refreshShoppingLists(queryClient)])
  }

  const reading = useMutation({
    mutationFn: async (servings: number) => {
      const { items } = await queryClient.query({ ...getRecipeStockQueryOptions({ path: { recipeId }, query: { servings } }), networkMode: 'always', staleTime: 0 })

      return items.filter(({ inStock }) => {
        return inStock > 0
      }).map((item) => {
        return toUsedIngredient(item, units.data ?? [])
      })
    },
  })
  const creation = useMutation({ ...createStockConsumptionMutationOptions(), onSettled: refresh })
  const cancellation = useMutation({ ...cancelStockConsumptionMutationOptions(), onSettled: refresh })

  return {
    cancelError: cancellation.error,
    consumeError: creation.error,
    isReading: reading.isPending,
    readError: reading.error,
    cancel: (id: string) => {
      cancellation.mutate({ path: { id } })
    },
    consume: (ingredients: UsedIngredient[], onConsumed: (consumptionId: string) => void) => {
      const id = generateId()

      creation.mutate(
        { body: { id, recipeId, items: toConsumedItems(ingredients), occurredAt: apiNow() } },
        {
          onSuccess: () => {
            onConsumed(id)
          },
        },
      )
    },
    dismissErrors: () => {
      reading.reset()
      creation.reset()
      cancellation.reset()
    },

    /** Calls onRead with the ingredients of the recipe the stock holds, for `servings`. */
    read: (servings: number, onRead: (ingredients: UsedIngredient[]) => void) => {
      reading.mutate(servings, { onSuccess: onRead })
    },
  }
}
