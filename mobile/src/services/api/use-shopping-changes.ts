import { useMutation, useQueryClient } from '@tanstack/react-query'

import { apiNow } from './api-now'
import { setShoppingItemAdded } from './gen/clients/setShoppingItemAdded'
import { setShoppingItemChecked } from './gen/clients/setShoppingItemChecked'
import { setShoppingItemRemoved } from './gen/clients/setShoppingItemRemoved'
import { shoppingListsKey } from './use-shopping-list'

import type { QueryClient } from '@tanstack/react-query'

import type { ShoppingItem } from '@/components/shopping/shopping'
import type { ShoppingItemChange } from '@/components/shopping/shopping-item-sheet'

import type { ShoppingList } from './gen/types/ShoppingList'
import type { ShoppingListItem } from './gen/types/ShoppingListItem'

type ListSnapshot = Array<[readonly unknown[], ShoppingList | undefined]>

/** A check or a removal of an item as the list shows it, or its undo when `isSet` is false. */
type StatusChange = { isSet: boolean; item: ShoppingItem; }

/** Checks, removes, restores and adds items; checks and removals show at once, and come back undone when the API refuses them. */
export const useShoppingChanges = () => {
  const queryClient = useQueryClient()
  const checking = useMutation({
    mutationFn: async ({ isSet, item }: StatusChange) => {
      return setShoppingItemChecked({ body: { ...shownNeedsOf(item), checked: isSet }, path: { ingredientId: item.ingredientId } }).unwrap()
    },
    ...optimisticLists(queryClient, checkItem),
  })
  const removal = useMutation({
    mutationFn: async ({ isSet, item }: StatusChange) => {
      return setShoppingItemRemoved({ body: { ...shownNeedsOf(item), removed: isSet }, path: { ingredientId: item.ingredientId } }).unwrap()
    },
    ...optimisticLists(queryClient, removeItem),
  })
  const addition = useMutation({
    mutationFn: async ({ ingredientId, change }: { change: ShoppingItemChange; ingredientId: string; }) => {
      return setShoppingItemAdded({ body: { ...change, changedAt: apiNow() }, path: { ingredientId } }).unwrap()
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: shoppingListsKey })
    },
  })

  return {
    error: checking.error ?? removal.error ?? addition.error,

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

const checkItem = (list: ShoppingList, { isSet, item }: StatusChange): ShoppingList => {
  return {
    items: list.items.map((listed) => {
      return isShownAs(listed, item) ? { ...listed, status: isSet ? 'CHECKED' : 'TO_BUY' } : listed
    }),
  }
}

const isShownAs = (listed: ShoppingListItem, item: ShoppingItem) => {
  return listed.ingredientId === item.ingredientId && listed.unitCode === (item.unitCode ?? null)
}

/** Shows `edit` on every loaded list as soon as it is sent, puts the lists back if the API refuses it, then refreshes them. */
const optimisticLists = (queryClient: QueryClient, edit: (list: ShoppingList, change: StatusChange) => ShoppingList) => {
  return {
    onError: (_error: Error, _change: StatusChange, snapshot: ListSnapshot | undefined) => {
      if (snapshot === undefined) {
        return
      }

      for (const [queryKey, list] of snapshot) {
        queryClient.setQueryData(queryKey, list)
      }
    },
    onMutate: async (change: StatusChange): Promise<ListSnapshot> => {
      await queryClient.cancelQueries({ queryKey: shoppingListsKey })

      const snapshot = queryClient.getQueriesData<ShoppingList>({ queryKey: shoppingListsKey })

      queryClient.setQueriesData<ShoppingList>({ queryKey: shoppingListsKey }, (list) => {
        return list && edit(list, change)
      })

      return snapshot
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: shoppingListsKey })
    },
  }
}

/** A removal hides the item; its undo waits for the list to be read again. */
const removeItem = (list: ShoppingList, { isSet, item }: StatusChange): ShoppingList => {
  if (!isSet) {
    return list
  }

  return {
    items: list.items.filter((listed) => {
      return !isShownAs(listed, item)
    }),
  }
}

/** The needs of the item as the list shows them, which a check or a removal covers. */
const shownNeedsOf = (item: ShoppingItem) => {
  return {
    addedNeed: item.added !== undefined,
    changedAt: apiNow(),
    needs: item.usages.map(({ mealPlanEntryId, quantity }) => {
      return { mealPlanEntryId, quantity, unitCode: item.unitCode ?? '' }
    }),
  }
}
