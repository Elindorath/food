import { useState } from 'react'
import { Keyboard } from 'react-native'

import { useSettings } from '@/account/settings'
import { startOfWeek } from '@/components/planning/planning'
import { PlanningScreen } from '@/screens/planning-screen/planning-screen'
import { usePlanningChanges } from '@/services/api/use-planning-changes'
import { usePlanningWeek } from '@/services/api/use-planning-week'
import { useRecipeSearch } from '@/services/api/use-recipe-search'

import type { RootStackParameterList, TabParameterList } from '../types'
import { useRecipeFilters } from '../use-recipe-filters'

import { usePlanningChangeError } from './use-planning-change-error'

import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import type { SearchSort } from '@/components/search/search-results'
import type { PlanningScreenProps } from '@/screens/planning-screen/planning-screen'

type PlanningRouteProps = CompositeScreenProps<
  BottomTabScreenProps<TabParameterList, 'planning'>,
  NativeStackScreenProps<RootStackParameterList>
>

/** The week of the `weekOf` parameter, the current one by default; a recipe added from the sheet gets the default servings. */
export const PlanningRoute = ({ navigation, route }: PlanningRouteProps) => {
  const { settings } = useSettings()
  const today = Temporal.Now.plainDateISO()
  const weekOf = route.params?.weekOf
  const weekStart = startOfWeek(weekOf === undefined ? today : Temporal.PlainDate.from(weekOf))
  const week = usePlanningWeek(weekStart)
  const changes = usePlanningChanges()
  const changeError = usePlanningChangeError(changes.error)
  const search = useSlotSearch()

  return (
    <PlanningScreen
      changeError={changeError}
      filtersSheet={search.filtersSheet}
      hasError={week.isError}
      isLoading={week.isPending}
      meals={week.data}
      onAddMeal={
        (date, meal, recipe) => {
          changes.plan({ recipeId: recipe.id, date, meal, servings: settings.defaultServings })
        }
      }
      onChangeMeal={changes.change}
      onChangeWeek={
        (start) => {
          navigation.setParams({ weekOf: start.toString() })
        }
      }
      onDismissError={changes.dismissError}
      onOpenRecipe={
        (recipeId) => {
          navigation.navigate('recipeDetail', { recipeId })
        }
      }
      onOpenSlotSheet={search.reset}
      onRemoveMeal={changes.remove}
      onRestoreMeal={
        ({ date, meal, recipe, servings }) => {
          changes.plan({ recipeId: recipe.id, date, meal, servings })
        }
      }
      onRetry={
        () => {
          void week.refetch()
        }
      }
      search={search.panel}
      today={today}
      weekStart={weekStart}
    />
  )
}

/**
 * The search of the sheet that fills a slot, as the text is typed and within the filters, which start from the food
 * preferences; `reset` empties it and brings back the filters of the preferences.
 */
const useSlotSearch = () => {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SearchSort>('RELEVANCE')
  const filters = useRecipeFilters({ query })
  const search = useRecipeSearch(query, sort, { filters: filters.query, isFiltered: filters.isFiltered })
  const panel: PlanningScreenProps['search'] = {
    filters: {
      active: filters.chips,
      count: filters.count,
      onReset: filters.isInitial ? undefined : filters.reset,
      shortcuts: filters.shortcuts,
      onPress: () => {
        Keyboard.dismiss()
        filters.open()
      },
    },
    hasPreferences: filters.hasPreferences,
    isError: search.isError,
    isLoading: search.isLoading,
    isLoadingMore: search.isLoadingMore,
    onEndReached: search.loadMore,
    onQueryChange: setQuery,
    onRetry: search.retry,
    onSortChange: setSort,
    resultCount: search.total,
    results: search.results,
    sort,
    onSearch: () => {
      Keyboard.dismiss()
    },
  }

  return {
    filtersSheet: filters.sheet,
    panel,
    reset: () => {
      setQuery('')
      filters.reset()
    },
  }
}
