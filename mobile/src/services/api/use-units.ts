import { queryOptions, useQuery } from '@tanstack/react-query'

import { useSettings } from '@/account/settings'

import { fetchAllPages } from './fetch-all-pages'
import { listUnits } from './gen/clients/listUnits'
import { listUnitsQueryKey } from './gen/hooks/useListUnits'
import { toUnitOption } from './to-unit-option'

import type { MeasuredUnit } from '@/components/ingredient/new-ingredient'

const PAGE_LIMIT = 100

const allUnitsQueryOptions = queryOptions({
  queryKey: [...listUnitsQueryKey(), 'all'],
  queryFn: async ({ signal }) => {
    return fetchAllPages(async (cursor) => {
      return listUnits({ query: { cursor, limit: PAGE_LIMIT }, signal }).unwrap()
    })
  },
})

/** Every unit not retired with its dimension, which the new-ingredient sheet groups them by. */
const useMeasuredUnits = () => {
  const { settings } = useSettings()

  return useQuery({
    ...allUnitsQueryOptions,
    select: (units): MeasuredUnit[] => {
      return units.map((unit) => {
        return { ...toUnitOption(unit, settings.unitSystem), dimension: unit.dimension }
      })
    },
  })
}

/** Every unit not retired, with what shows its quantities in the unit system chosen in the settings. */
const useUnits = () => {
  const { settings } = useSettings()

  return useQuery({
    ...allUnitsQueryOptions,
    select: (units) => {
      return units.map((unit) => {
        return toUnitOption(unit, settings.unitSystem)
      })
    },
  })
}

export { allUnitsQueryOptions, useMeasuredUnits, useUnits }
