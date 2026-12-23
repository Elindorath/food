import { useMutation, useQueryClient } from '@tanstack/react-query'

import { FALLBACK_LOCATION } from '@/components/stock/stock'

import { apiNow } from './api-now'
import { putAwayShopping } from './gen/clients/putAwayShopping'
import { setShoppingItemAdded } from './gen/clients/setShoppingItemAdded'
import { setShoppingItemChecked } from './gen/clients/setShoppingItemChecked'
import { setShoppingItemRemoved } from './gen/clients/setShoppingItemRemoved'
import { generateId } from './generate-id'
import { refreshShoppingLists, shoppingListsKey } from './use-shopping-list'
import { stockKey } from './use-stock'

import type { QueryClient } from '@tanstack/react-query'

import type { ShoppingItem } from '@/components/shopping/shopping'
import type { ShoppingItemChange } from '@/components/shopping/shopping-item-sheet'
import type { StockLocation } from '@/components/stock/stock'

import type { ShoppingList } from './gen/types/ShoppingList'
import type { ShoppingListItem } from './gen/types/ShoppingListItem'

type ListSnapshot = Array<[readonly unknown[], ShoppingList | undefined]>

/** Checked items stored in the stock, each at its location by item id. */
type PutAway = { items: ShoppingItem[]; locations: { [id: string]: StockLocation; }; }

/** A check or a removal of an item as the list shows it, or its undo when `isSet` is false. */
type StatusChange = { isSet: boolean; item: ShoppingItem; }

/**
 * Checks, removes, restores, adds and puts away items; checks, removals and putting away show at once, and come back
 * undone when the API refuses them.
 */
export const useShoppingChanges = () => {
  const queryClient = useQueryClient()
  const checking = useMutation({
    mutationFn: async ({ isSet, item }: StatusChange) => {
      return setShoppingItemChecked({ body: { ...statusBody(item), checked: isSet }, path: { ingredientId: item.ingredientId } }).unwrap()
    },
    ...optimisticLists(queryClient, checkItem),
  })
  const removal = useMutation({
    mutationFn: async ({ isSet, item }: StatusChange) => {
      return setShoppingItemRemoved({ body: { ...statusBody(item), removed: isSet }, path: { ingredientId: item.ingredientId } }).unwrap()
    },
    ...optimisticLists(queryClient, removeItem),
  })
  const putting = useMutation(putAwayOptions(queryClient))
  const addition = useMutation(additionOptions(queryClient))

  return {
    error: checking.error ?? removal.error ?? addition.error ?? putting.error,

    /** Adds an ingredient by hand, without quantity. */
    add: (ingredientId: string) => {
      addition.mutate({ ingredientId, change: { quantity: null, unitCode: null } })
    },
    changeAdded: (item: ShoppingItem, change: ShoppingItemChange) => {
      addition.mutate({ ingredientId: item.ingredientId, change })
    },
    check: (item: ShoppingItem, isChecked: boolean) => {
      checking.mutate({ isSet: isChecked, item })
    },
    dismissError: () => {
      checking.reset()
      removal.reset()
      addition.reset()
      putting.reset()
    },

    /** Stores the checked items in the stock: they leave the list. */
    putAway: (items: ShoppingItem[], locations: { [id: string]: StockLocation; }) => {
      putting.mutate({ items, locations })
    },
    remove: (item: ShoppingItem) => {
      removal.mutate({ isSet: true, item })
    },

    /** Undoes a removal: the item comes back at its place once the list is read again. */
    restore: (item: ShoppingItem) => {
      removal.mutate({ isSet: false, item })
    },
  }
}

/** Adds an ingredient by hand, or changes its quantity; the list is read again for its aisle and quantity. */
const additionOptions = (queryClient: QueryClient) => {
  return {
    mutationFn: async ({ ingredientId, change }: { change: ShoppingItemChange; ingredientId: string; }) => {
      return setShoppingItemAdded({ body: { ...change, changedAt: apiNow() }, path: { ingredientId } }).unwrap()
    },
    onSettled: async () => {
      await refreshShoppingLists(queryClient)
    },
  }
}

const checkItem = (list: ShoppingList, { isSet, item }: StatusChange): ShoppingList => {
  return {
    ...list,
    items: list.items.map((listed) => {
      return isShownAs(listed, item) ? { ...listed, status: isSet ? 'CHECKED' : 'TO_BUY' } : listed
    }),
  }
}

const isShownAs = (listed: ShoppingListItem, item: ShoppingItem) => {
  return listed.ingredientId === item.ingredientId && listed.unitCode === (item.unitCode ?? null)
}

/** Shows `edit` on every loaded list as soon as it is sent, puts the lists back if the API refuses it, then refreshes them. */
const optimisticLists = <Change>(queryClient: QueryClient, edit: (list: ShoppingList, change: Change) => ShoppingList) => {
  return {
    onError: (_error: Error, _change: Change, snapshot: ListSnapshot | undefined) => {
      if (snapshot === undefined) {
        return
      }

      for (const [queryKey, list] of snapshot) {
        queryClient.setQueryData(queryKey, list)
      }
    },
    onMutate: async (change: Change): Promise<ListSnapshot> => {
      await queryClient.cancelQueries({ queryKey: shoppingListsKey })

      const snapshot = queryClient.getQueriesData<ShoppingList>({ queryKey: shoppingListsKey })

      queryClient.setQueriesData<ShoppingList>({ queryKey: shoppingListsKey }, (list) => {
        return list && edit(list, change)
      })

      return snapshot
    },
    onSettled: async () => {
      await refreshShoppingLists(queryClient)
    },
  }
}

/** Put away items leave the list. */
const putAwayItems = (list: ShoppingList, { items }: PutAway): ShoppingList => {
  return {
    ...list,
    items: list.items.filter((listed) => {
      return items.every((item) => {
        return !isShownAs(listed, item)
      })
    }),
  }
}

/** Stores each item as a new batch at its location; the items leave the list at once, then the list and the stock are read again. */
const putAwayOptions = (queryClient: QueryClient) => {
  return {
    mutationFn: async ({ items, locations }: PutAway) => {
      return putAwayShopping({
        body: {
          changedAt: apiNow(),
          items: items.map((item) => {
            return {
              ingredientId: item.ingredientId,
              stockItemId: generateId(),
              addedNeed: item.added !== undefined,
              locationCode: locations[item.id] ?? FALLBACK_LOCATION,
              needs: shownNeedsOf(item),
              quantity: item.quantity ?? null,
              recipeNeeds: recipeIdsOf(item),
              unitCode: item.unitCode ?? null,
            }
          }),
        },
      }).unwrap()
    },
    ...optimisticLists(queryClient, putAwayItems),
    onSettled: async () => {
      await Promise.all([refreshShoppingLists(queryClient), queryClient.invalidateQueries({ queryKey: stockKey })])
    },
  }
}

/** The recipes of the needs added from recipes. */
const recipeIdsOf = (item: ShoppingItem) => {
  return (item.recipeNeeds ?? []).map(({ recipeId }) => {
    return recipeId
  })
}

/** A removal hides the item; its undo waits for the list to be read again. */
const removeItem = (list: ShoppingList, { isSet, item }: StatusChange): ShoppingList => {
  if (!isSet) {
    return list
  }

  return {
    ...list,
    items: list.items.filter((listed) => {
      return !isShownAs(listed, item)
    }),
  }
}

/** The needs of the item as the list shows them. */
const shownNeedsOf = (item: ShoppingItem) => {
  return item.usages.map(({ mealPlanEntryId, quantity }) => {
    return { mealPlanEntryId, quantity, unitCode: item.unitCode ?? '' }
  })
}

/** What a check or a removal covers: the needs as the list shows them, and those added by hand or from recipes. */
const statusBody = (item: ShoppingItem) => {
  return { addedNeed: item.added !== undefined, changedAt: apiNow(), needs: shownNeedsOf(item), recipeNeeds: recipeIdsOf(item) }
}
