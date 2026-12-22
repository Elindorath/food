import { useMutation, useQueryClient } from '@tanstack/react-query'

import { apiNow } from './api-now'
import { createStockItem } from './gen/clients/createStockItem'
import { deleteStockItem } from './gen/clients/deleteStockItem'
import { setIngredientStaple } from './gen/clients/setIngredientStaple'
import { updateStockItem } from './gen/clients/updateStockItem'
import { generateId } from './generate-id'
import { toCreateStockItem, toStockItemPatch } from './to-stock-item'
import { shoppingListsKey } from './use-shopping-list'
import { stockKey } from './use-stock'

import type { QueryClient } from '@tanstack/react-query'

import type { StockItem, StockItemChange, StockItemDraft } from '@/components/stock/stock'

import type { StockItemPatch } from './gen/types/StockItemPatch'
import type { Stock } from './use-stock'

/** A write to the stock: what the stock shows until the API answers, and its request. */
type StockWrite = {
  send: () => Promise<unknown>;
  show: (stock: Stock) => Stock;
}

/** Adds, changes, removes and restores items; each write shows at once, and comes back undone when the API refuses it. */
export const useStockChanges = () => {
  const queryClient = useQueryClient()
  const writing = useMutation({
    mutationFn: async (writes: StockWrite[]) => {
      for (const { send } of writes) {
        // eslint-disable-next-line no-await-in-loop -- A batch made a basic is removed once the basic is stored.
        await send()
      }
    },
    ...optimisticStock(queryClient),
  })

  return {
    error: writing.error,

    /** Adds a batch completed in « Nouvel article », or a basic when it is one. */
    add: (draft: StockItemDraft, ingredientId: string) => {
      writing.mutate([draft.isBasic ? stapleWrite(ingredientId, draft.name, true) : createWrite(ingredientId, draft)])
    },

    /** Sends the changes made to `item` in its sheet; made a basic, the batch leaves the stock. */
    change: (item: StockItem, change: StockItemChange) => {
      const edited = { ...item, ...change }

      if (edited.isBasic) {
        writing.mutate([stapleWrite(item.ingredientId, item.name, true), deleteWrite(item.id)])

        return
      }

      const patch = toStockItemPatch(change, edited, apiNow())

      if (patch !== undefined) {
        writing.mutate([updateWrite(item.id, patch)])
      }
    },
    dismissError: () => {
      writing.reset()
    },
    remove: (item: StockItem) => {
      writing.mutate([item.isBasic ? stapleWrite(item.ingredientId, item.name, false) : deleteWrite(item.id)])
    },

    /** Undoes a removal: a removed batch comes back under a new id, as the API keeps removed ids. */
    restore: (item: StockItem) => {
      writing.mutate([item.isBasic ? stapleWrite(item.ingredientId, item.name, true) : createWrite(item.ingredientId, item)])
    },
  }
}

const createWrite = (ingredientId: string, draft: StockItemDraft): StockWrite => {
  const batch = toCreateStockItem(generateId(), ingredientId, draft)

  return {
    send: async () => {
      return createStockItem({ body: batch }).unwrap()
    },
    show: (stock) => {
      return { ...stock, items: [...stock.items, { ...batch, id: batch.id ?? '', name: draft.name, quantity: toNumber(batch.quantity) }] }
    },
  }
}

const deleteWrite = (id: string): StockWrite => {
  return {
    send: async () => {
      return deleteStockItem({ path: { id } }).unwrap()
    },
    show: (stock) => {
      return { ...stock, items: stock.items.filter((item) => {
        return item.id !== id
      }) }
    },
  }
}

/** Shows the writes on the stock as soon as they are sent, puts the stock back if the API refuses them, then refreshes it. */
const optimisticStock = (queryClient: QueryClient) => {
  return {
    onError: (_error: Error, _writes: StockWrite[], context: { snapshot: Stock | undefined; } | undefined) => {
      queryClient.setQueryData(stockKey, context?.snapshot)
    },
    onMutate: async (writes: StockWrite[]) => {
      await queryClient.cancelQueries({ queryKey: stockKey })

      const snapshot = queryClient.getQueryData<Stock>(stockKey)

      queryClient.setQueryData<Stock>(stockKey, (stock) => {
        return stock && writes.reduce((shown, { show }) => {
          return show(shown)
        }, stock)
      })

      return { snapshot }
    },
    onSettled: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: stockKey }), queryClient.invalidateQueries({ queryKey: shoppingListsKey })])
    },
  }
}

const stapleWrite = (ingredientId: string, name: string, isStaple: boolean): StockWrite => {
  return {
    send: async () => {
      return setIngredientStaple({ body: { changedAt: apiNow(), staple: isStaple }, path: { ingredientId } }).unwrap()
    },
    show: (stock) => {
      const others = stock.staples.filter((staple) => {
        return staple.ingredientId !== ingredientId
      })

      return { ...stock, staples: isStaple ? [...others, { ingredientId, name }] : others }
    },
  }
}

const toNumber = (quantity?: StockItemPatch['quantity']) => {
  return (quantity === null || quantity === undefined) ? null : Number(quantity)
}

const updateWrite = (id: string, patch: StockItemPatch): StockWrite => {
  const { bestBefore, locationCode, quantity, unitCode = null } = patch

  return {
    send: async () => {
      return updateStockItem({ body: patch, path: { id } }).unwrap()
    },
    show: (stock) => {
      return { ...stock, items: stock.items.map((item) => {
        return item.id === id
          ? {
              ...item,
              ...(bestBefore !== undefined && { bestBefore }),
              ...(locationCode !== undefined && { locationCode }),
              ...('quantity' in patch && { quantity: toNumber(quantity), unitCode }),
            }
          : item
      }) }
    },
  }
}
