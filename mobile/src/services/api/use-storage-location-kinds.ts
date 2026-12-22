import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchAllPages } from './fetch-all-pages'
import { listStorageLocationKinds } from './gen/clients/listStorageLocationKinds'
import { listStorageLocationKindsQueryKey } from './gen/hooks/useListStorageLocationKinds'

import type { StorageLocationKind } from './gen/types/StorageLocationKind'

const PAGE_LIMIT = 100

const allStorageLocationKindsQueryOptions = queryOptions({
  queryKey: [...listStorageLocationKindsQueryKey(), 'all'],
  queryFn: async ({ signal }) => {
    return fetchAllPages(async (cursor) => {
      return listStorageLocationKinds({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
    })
  },
  select: (locations: StorageLocationKind[]) => {
    return locations.map(({ code, label }) => {
      return { label, value: code }
    })
  },
})

/** Every storage location not retired, in the order of the stock, as options. */
export const useStorageLocationKinds = () => {
  return useQuery(allStorageLocationKindsQueryOptions)
}
