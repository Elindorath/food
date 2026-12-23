import { queryOptions, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { useIsOnline } from '../network/use-is-online'

import { getShoppingList } from './gen/clients/getShoppingList'
import { applyShoppingChanges } from './shopping-change'
import { shoppingListsKey } from './shopping-lists'
import { shoppingChangesKey } from './shopping-queue'
import { toShoppingItem } from './to-shopping-item'

import type { QueryClient } from '@tanstack/react-query'

import type { ShoppingList } from './gen/types/ShoppingList'
import type { ShoppingChangeState } from './shopping-queue'

/**
 * The list last read from the API, with the changes still to send. Offline, days whose list was never read show the
 * list last read: the list of a day starts on that day.
 */
export const useShoppingList = (from: Temporal.PlainDate, until: Temporal.PlainDate) => {
  const queryClient = useQueryClient()
  const isOnline = useIsOnline()
  const waiting = useMutationState<ShoppingChangeState>({ filters: { mutationKey: shoppingChangesKey, status: 'pending' } })
  const select = useCallback((list: ShoppingList) => {
    return selectShoppingList(applyShoppingChanges(list, waiting.flatMap(({ variables }) => {
      return variables === undefined ? [] : [variables]
    })))
  }, [waiting])

  return useQuery({
    ...shoppingListQueryOptions(from, until),
    select,
    initialData: () => {
      return isOnline ? undefined : latestList(queryClient)?.data
    },
    initialDataUpdatedAt: () => {
      return latestList(queryClient)?.dataUpdatedAt
    },
  })
}

/** The list last read from the API, whatever its days. */
const latestList = (queryClient: QueryClient) => {
  return queryClient.getQueryCache().findAll({ queryKey: shoppingListsKey }).map(({ queryKey }) => {
    return queryClient.getQueryState<ShoppingList>(queryKey)
  }).reduce((latest, list) => {
    return (list?.dataUpdatedAt ?? 0) > (latest?.dataUpdatedAt ?? 0) ? list : latest
  }, undefined)
}

/** The items to buy and in the cart, and the ingredients left out for the stock or as basics. */
const selectShoppingList = ({ items, stocked }: ShoppingList) => {
  return {
    items: items.map((item) => {
      return toShoppingItem(item)
    }),
    stocked: stocked.map(({ ingredientId, name, aisleCode }) => {
      return { id: ingredientId, name, aisle: aisleCode }
    }),
  }
}

/** The list of the meals planned from `from` to `until`, by aisle, and the items added by hand. */
const shoppingListQueryOptions = (from: Temporal.PlainDate, until: Temporal.PlainDate) => {
  const range = { from: from.toString(), to: until.toString() }

  return queryOptions({
    queryKey: [...shoppingListsKey, range],
    queryFn: async ({ signal }) => {
      return getShoppingList({ query: range, signal }).unwrap()
    },
  })
}
