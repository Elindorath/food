import type { QueryClient } from '@tanstack/react-query'

/** Prefix of the key of every shopping list, to refresh them once an item changes. */
const shoppingListsKey = [{ url: '/me/shopping-list' }] as const

/** Prefix of the key of every recipe stock overview, which tells what the shopping list holds. */
const recipeStocksKey = [{ url: '/me/recipe-stock/:recipeId' }] as const

/** The shopping lists, and the recipe stock overviews that read them. */
const refreshShoppingLists = async (queryClient: QueryClient) => {
  await Promise.all([queryClient.invalidateQueries({ queryKey: shoppingListsKey }), queryClient.invalidateQueries({ queryKey: recipeStocksKey })])
}

export { refreshShoppingLists, shoppingListsKey }
