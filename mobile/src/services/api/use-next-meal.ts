import { queryOptions, useQuery } from '@tanstack/react-query'

import { listMealPlanEntries } from './gen/clients/listMealPlanEntries'
import { toPlannedMeal } from './to-planned-meal'
import { planningWeeksKey } from './use-planning-week'

// The API reads at most 31 days at once.
const DAYS_AHEAD = 30

/**
 * The next meal of the recipe, from today to 30 days ahead. Kept under the key of the planned weeks, as a list of
 * meals: changes of the planning show on it and refresh it.
 */
export const useNextMeal = (recipeId: string) => {
  const today = Temporal.Now.plainDateISO()
  const query = { recipeId, from: today.toString(), to: today.add({ days: DAYS_AHEAD }).toString() }

  return useQuery(queryOptions({
    queryKey: [...planningWeeksKey, query],
    queryFn: async ({ signal }) => {
      const { items } = await listMealPlanEntries({ query: { ...query, limit: 1 }, signal }).unwrap()

      return items
    },
    select: (entries) => {
      const entry = entries.at(0)

      return entry === undefined ? undefined : toPlannedMeal(entry)
    },
  }))
}
