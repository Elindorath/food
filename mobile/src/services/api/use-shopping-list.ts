import { queryOptions, useQuery } from '@tanstack/react-query'

import { getShoppingList } from './gen/clients/getShoppingList'
import { toShoppingItem } from './to-shopping-item'

import type { ShoppingList } from './gen/types/ShoppingList'

/** Prefix of the key of every shopping list, to refresh them once an item changes. */
const shoppingListsKey = [{ url: '/me/shopping-list' }] as const

const selectShoppingItems = ({ items }: ShoppingList) => {
  return items.map((item) => {
    return toShoppingItem(item)
  })
}

/** The list of the meals planned from `from` to `until`, by aisle, and the items added by hand. */
const shoppingListQueryOptions = (from: Temporal.PlainDate, until: Temporal.PlainDate) => {
  const range = { from: from.toString(), to: until.toString() }

  return queryOptions({
    queryKey: [...shoppingListsKey, range],
    select: selectShoppingItems,
    queryFn: async ({ signal }) => {
      return getShoppingList({ query: range, signal }).unwrap()
    },
  })
}

const useShoppingList = (from: Temporal.PlainDate, until: Temporal.PlainDate) => {
  return useQuery(shoppingListQueryOptions(from, until))
}

export { shoppingListsKey, useShoppingList }
