import { useQuery } from '@tanstack/react-query'

import { toExpiringItems } from '@/components/home/home'
import { endOfWeek, startOfWeek } from '@/components/planning/planning'
import { listMyRecipesQueryOptions } from '@/services/api/gen/hooks/useListMyRecipes'
import { usePlanningWeek } from '@/services/api/use-planning-week'
import { readStateOf } from '@/services/api/use-read-state'
import { useShoppingList } from '@/services/api/use-shopping-list'
import { useStock } from '@/services/api/use-stock'
import { useUnits } from '@/services/api/use-units'
import { useIsOnline } from '@/services/network/use-is-online'

import type { RecipeSummaryPage } from '@/services/api/gen/types/RecipeSummaryPage'

const hasRecipes = (page: RecipeSummaryPage) => {
  return page.items.length > 0
}

/** The oldest of the given dates, or undefined without any. */
const oldestOf = (dates: Array<Temporal.Instant | undefined>) => {
  return dates.reduce((oldest, date) => {
    if (oldest === undefined || date === undefined) {
      return oldest ?? date
    }

    return Temporal.Instant.compare(date, oldest) < 0 ? date : oldest
  }, undefined)
}

/**
 * The sections of the home on `today`, from the queries of the tabs. A section is undefined while its data loads or
 * could not be loaded; `hasError` when none could be. Offline, `offlineSince` is the date of the oldest data shown.
 */
const useHome = (today: Temporal.PlainDate) => {
  const until = endOfWeek(today)
  const week = usePlanningWeek(startOfWeek(today))
  const stock = useStock()
  const units = useUnits()
  const shopping = useShoppingList(today, until)
  const recipes = useQuery({ ...listMyRecipesQueryOptions(), select: hasRecipes })
  const isOnline = useIsOnline()
  const queries = [recipes, shopping, stock, week]
  const states = queries.map((query) => {
    return readStateOf(query, isOnline)
  })

  return {
    expiringItems: stock.data && toExpiringItems(stock.data, units.data ?? [], today),
    hasError: [shopping, stock, week].every((query) => {
      return query.data === undefined && readStateOf(query, isOnline).hasError
    }),
    isFirstLaunch: recipes.data === false && week.data?.length === 0 && stock.data?.length === 0,
    isLoading: states.some(({ isLoading }) => {
      return isLoading
    }),
    meals: week.data,
    offlineSince: oldestOf(states.map(({ offlineSince }) => {
      return offlineSince
    })),
    shoppingList: shopping.data && {
      itemCount: shopping.data.items.filter(({ checked }) => {
        return !checked
      }).length,
      until,
    },
    retry: () => {
      for (const query of queries) {
        void query.refetch()
      }
    },
  }
}

export { useHome }
