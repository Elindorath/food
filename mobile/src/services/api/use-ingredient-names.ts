import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchAllPages } from './fetch-all-pages'
import { listIngredients } from './gen/clients/listIngredients'
import { listIngredientsQueryKey } from './gen/hooks/useListIngredients'

const PAGE_LIMIT = 100

const ingredientNamesQueryOptions = (ids: string[]) => {
  return queryOptions({
    enabled: ids.length > 0,
    queryKey: [...listIngredientsQueryKey({ query: { ids } }), 'all'],
    queryFn: async ({ signal }) => {
      return fetchAllPages(async (cursor) => {
        return listIngredients({ query: { cursor, ids, limit: PAGE_LIMIT }, signal }).unwrap()
      })
    },
    select: (ingredients) => {
      return new Map(ingredients.map(({ id, name }) => {
        return [id, name]
      }))
    },
  })
}

/** Names of the given ingredients, by id; not requested without ids. */
const useIngredientNames = (ids: string[]) => {
  return useQuery(ingredientNamesQueryOptions(ids))
}

export { useIngredientNames }
