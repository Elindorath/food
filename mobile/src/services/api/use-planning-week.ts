import { queryOptions, useQuery } from '@tanstack/react-query'

import { DAYS_PER_WEEK } from '@/components/planning/planning'

import { fetchAllPages } from './fetch-all-pages'
import { listMealPlanEntries } from './gen/clients/listMealPlanEntries'
import { toPlannedMeal } from './to-planned-meal'

import type { MealPlanEntry } from './gen/types/MealPlanEntry'

const PAGE_LIMIT = 100

/** Prefix of the key of every planned week, to refresh them once a meal changes. */
const planningWeeksKey = [{ url: '/me/meal-plan-entries' }] as const

/** The meals of the 7 days from `weekStart`, in the order of their days, slots and dish types. */
const planningWeekQueryOptions = (weekStart: Temporal.PlainDate) => {
  const range = { from: weekStart.toString(), to: weekStart.add({ days: DAYS_PER_WEEK - 1 }).toString() }

  return queryOptions({
    queryKey: [...planningWeeksKey, range],
    select: selectPlannedMeals,
    queryFn: async ({ signal }) => {
      return fetchAllPages(async (cursor) => {
        return listMealPlanEntries({ query: { ...range, cursor, limit: PAGE_LIMIT }, signal }).unwrap()
      })
    },
  })
}

const selectPlannedMeals = (entries: MealPlanEntry[]) => {
  return entries.map((entry) => {
    return toPlannedMeal(entry)
  })
}

const usePlanningWeek = (weekStart: Temporal.PlainDate) => {
  return useQuery(planningWeekQueryOptions(weekStart))
}

export { planningWeeksKey, usePlanningWeek }
