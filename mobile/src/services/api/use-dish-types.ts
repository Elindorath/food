import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchAllPages } from './fetch-all-pages'
import { listDishTypes } from './gen/clients/listDishTypes'
import { listDishTypesQueryKey } from './gen/hooks/useListDishTypes'

const PAGE_LIMIT = 100

const allDishTypesQueryOptions = queryOptions({
  queryKey: [...listDishTypesQueryKey(), 'all'],
  queryFn: async ({ signal }) => {
    return fetchAllPages(async (cursor) => {
      return listDishTypes({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
    })
  },
})

/** Every dish type not retired, by rank. */
const useDishTypes = () => {
  return useQuery(allDishTypesQueryOptions)
}

export { allDishTypesQueryOptions, useDishTypes }
