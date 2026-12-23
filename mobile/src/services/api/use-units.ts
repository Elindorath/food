import { queryOptions, useQuery } from '@tanstack/react-query'

import { fetchAllPages } from './fetch-all-pages'
import { listUnits } from './gen/clients/listUnits'
import { listUnitsQueryKey } from './gen/hooks/useListUnits'

import type { MeasuredUnit } from '@/components/ingredient/new-ingredient'

const PAGE_LIMIT = 100

const allUnitsQueryOptions = queryOptions({
  queryKey: [...listUnitsQueryKey(), 'all'],
  queryFn: async ({ signal }) => {
    return fetchAllPages(async (cursor) => {
      return listUnits({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
    })
  },
  select: (units) => {
    return units.map(({ abbreviation, code, label }) => {
      return { name: label, abbreviation, code }
    })
  },
})

/** Every unit not retired with its dimension, which the new-ingredient sheet groups them by. */
const useMeasuredUnits = () => {
  return useQuery({
    ...allUnitsQueryOptions,
    select: (units): MeasuredUnit[] => {
      return units.map(({ abbreviation, code, dimension, label }) => {
        return { name: label, abbreviation, code, dimension }
      })
    },
  })
}

/** Every unit not retired, as the recipe screens name them. */
const useUnits = () => {
  return useQuery(allUnitsQueryOptions)
}

export { allUnitsQueryOptions, useMeasuredUnits, useUnits }
