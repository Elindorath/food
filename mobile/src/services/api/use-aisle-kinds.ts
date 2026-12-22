import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchAllPages } from './fetch-all-pages'
import { listAisleKinds } from './gen/clients/listAisleKinds'
import { listAisleKindsQueryKey } from './gen/hooks/useListAisleKinds'

const PAGE_LIMIT = 100

const allAisleKindsQueryOptions = queryOptions({
  queryKey: [...listAisleKindsQueryKey(), 'all'],
  queryFn: async ({ signal }) => {
    return fetchAllPages(async (cursor) => {
      return listAisleKinds({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
    })
  },
})

/** Every aisle not retired, in the order of the shopping list, as options. */
const useAisleKinds = () => {
  return useQuery({
    ...allAisleKindsQueryOptions,
    select: (aisleKinds) => {
      return aisleKinds.map(({ code, label }) => {
        return { label, value: code }
      })
    },
  })
}

/** Where the items of each aisle are usually put away, by aisle code; an aisle without usual place is absent. */
const useAisleStorageLocations = () => {
  return useQuery({
    ...allAisleKindsQueryOptions,
    select: (aisleKinds) => {
      return new Map(aisleKinds.flatMap(({ code, defaultStorageLocationCode }) => {
        return defaultStorageLocationCode === null ? [] : [[code, defaultStorageLocationCode] as const]
      }))
    },
  })
}

export { useAisleKinds, useAisleStorageLocations }
