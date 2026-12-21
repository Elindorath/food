import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchAllPages } from './fetch-all-pages'
import { listAisleKinds } from './gen/clients/listAisleKinds'
import { listAisleKindsQueryKey } from './gen/hooks/useListAisleKinds'

import type { AisleKind } from './gen/types/AisleKind'

const PAGE_LIMIT = 100

const allAisleKindsQueryOptions = queryOptions({
  queryKey: [...listAisleKindsQueryKey(), 'all'],
  queryFn: async ({ signal }) => {
    return fetchAllPages(async (cursor) => {
      return listAisleKinds({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
    })
  },
  select: (aisleKinds: AisleKind[]) => {
    return aisleKinds.map(({ code, label }) => {
      return { label, value: code }
    })
  },
})

/** Every aisle not retired, in the order of the shopping list, as options. */
export const useAisleKinds = () => {
  return useQuery(allAisleKindsQueryOptions)
}
