import { useState } from 'react'
import { Keyboard } from 'react-native'

import { useRecipeSearch } from '@/services/api/use-recipe-search'

import { useRecipeFilters } from '../use-recipe-filters'
import { useSearchHome, useSearchText } from '../use-search-home'

import type { SearchSort } from '@/components/search/search-results'
import type { PlanningScreenProps } from '@/screens/planning-screen/planning-screen'

/**
 * The search of the sheet that fills a slot, suggestions while typing, within the filters, which start from the food
 * preferences; `reset` empties it and brings back the filters of the preferences.
 */
export const useSlotSearch = () => {
  const text = useSearchText()
  const [sort, setSort] = useState<SearchSort>('RELEVANCE')
  const filters = useRecipeFilters({ query: text.searched })
  const search = useRecipeSearch(text.searched, sort, { filters: filters.query, isFiltered: filters.isFiltered })
  const { home, onSearch, recordSearch, suggestions } = useSearchHome({ onFilterByDishType: filters.filterByDishType, onFilterByIngredient: filters.filterByIngredient, text })
  const panel: PlanningScreenProps['search'] = {
    ...home,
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
    onQueryChange: text.change,
    onRetry: search.retry,
    onSearch,
    onSortChange: setSort,
    query: text.query,
    resultCount: search.total,
    results: search.results,
    sort,
    suggestions,
  }

  return {
    filtersSheet: filters.sheet,
    panel,

    /** Records the text of the search among the recent searches, as a recipe is chosen from it. */
    recordQuery: recordSearch,
    reset: () => {
      text.submit('')
      filters.reset()
    },
  }
}
