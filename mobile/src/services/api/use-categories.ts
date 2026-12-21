import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchAllPages } from './fetch-all-pages'
import { listCategories } from './gen/clients/listCategories'
import { listCategoriesQueryKey } from './gen/hooks/useListCategories'

const PAGE_LIMIT = 100

const allCategoriesQueryOptions = queryOptions({
  queryKey: [...listCategoriesQueryKey(), 'all'],
  queryFn: async ({ signal }) => {
    return fetchAllPages(async (cursor) => {
      return listCategories({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
    })
  },
})

/** Every category not retired, by label. */
export const useCategories = () => {
  return useQuery(allCategoriesQueryOptions)
}
