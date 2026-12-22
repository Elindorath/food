import { useQuery } from '@tanstack/react-query'

import { toExpiringItems } from '@/components/home/home'
import { endOfWeek, startOfWeek } from '@/components/planning/planning'
import { listMyRecipesQueryOptions } from '@/services/api/gen/hooks/useListMyRecipes'
import { usePlanningWeek } from '@/services/api/use-planning-week'
import { useShoppingList } from '@/services/api/use-shopping-list'
import { useStock } from '@/services/api/use-stock'
import { useUnits } from '@/services/api/use-units'

import type { RecipeSummaryPage } from '@/services/api/gen/types/RecipeSummaryPage'

const hasRecipes = (page: RecipeSummaryPage) => {
  return page.items.length > 0
}

/**
 * The sections of the home on `today`, from the queries of the tabs. A section is undefined while its data loads or
 * could not be loaded.
 */
const useHome = (today: Temporal.PlainDate) => {
  const until = endOfWeek(today)
  const week = usePlanningWeek(startOfWeek(today))
  const stock = useStock()
  const units = useUnits()
  const shopping = useShoppingList(today, until)
  const recipes = useQuery({ ...listMyRecipesQueryOptions(), select: hasRecipes })

  return {
    expiringItems: stock.data && toExpiringItems(stock.data, units.data ?? [], today),
    isFirstLaunch: recipes.data === false && week.data?.length === 0 && stock.data?.length === 0,
    isLoading: [recipes, shopping, stock, week].some(({ isPending }) => {
      return isPending
    }),
    meals: week.data,
    shoppingList: shopping.data && {
      itemCount: shopping.data.items.filter(({ checked }) => {
        return !checked
      }).length,
      until,
    },
  }
}

export { useHome }
