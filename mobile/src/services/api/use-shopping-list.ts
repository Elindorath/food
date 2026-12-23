import { queryOptions, useQuery } from '@tanstack/react-query'

import { getShoppingList } from './gen/clients/getShoppingList'
import { toShoppingItem } from './to-shopping-item'

import type { QueryClient } from '@tanstack/react-query'

import type { ShoppingList } from './gen/types/ShoppingList'

/** Prefix of the key of every shopping list, to refresh them once an item changes. */
const shoppingListsKey = [{ url: '/me/shopping-list' }] as const

/** Prefix of the key of every recipe stock overview, which tells what the shopping list holds. */
const recipeStocksKey = [{ url: '/me/recipe-stock/:recipeId' }] as const

/** The shopping lists, and the recipe stock overviews that read them. */
const refreshShoppingLists = async (queryClient: QueryClient) => {
  await Promise.all([queryClient.invalidateQueries({ queryKey: shoppingListsKey }), queryClient.invalidateQueries({ queryKey: recipeStocksKey })])
}

/** The items to buy and in the cart, and the ingredients left out for the stock or as basics. */
const selectShoppingList = ({ items, stocked }: ShoppingList) => {
  return {
    items: items.map((item) => {
      return toShoppingItem(item)
    }),
    stocked: stocked.map(({ ingredientId, name }) => {
      return { id: ingredientId, name }
    }),
  }
}

/** The list of the meals planned from `from` to `until`, by aisle, and the items added by hand. */
const shoppingListQueryOptions = (from: Temporal.PlainDate, until: Temporal.PlainDate) => {
  const range = { from: from.toString(), to: until.toString() }

  return queryOptions({
    queryKey: [...shoppingListsKey, range],
    select: selectShoppingList,
    queryFn: async ({ signal }) => {
      return getShoppingList({ query: range, signal }).unwrap()
    },
  })
}

const useShoppingList = (from: Temporal.PlainDate, until: Temporal.PlainDate) => {
  return useQuery(shoppingListQueryOptions(from, until))
}

export { recipeStocksKey, refreshShoppingLists, shoppingListsKey, useShoppingList }
