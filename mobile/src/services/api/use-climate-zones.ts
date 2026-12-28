import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchAllPages } from './fetch-all-pages'
import { listClimateZones } from './gen/clients/listClimateZones'
import { listClimateZonesQueryKey } from './gen/hooks/useListClimateZones'

const PAGE_LIMIT = 100

const allClimateZonesQueryOptions = queryOptions({
  queryKey: [...listClimateZonesQueryKey(), 'all'],
  queryFn: async ({ signal }) => {
    return fetchAllPages(async (cursor) => {
      return listClimateZones({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
    })
  },
})

/** The climate zones to choose from, by code. */
const useClimateZones = () => {
  return useQuery(allClimateZonesQueryOptions)
}

export { allClimateZonesQueryOptions, useClimateZones }
