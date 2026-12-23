import { Keyboard } from 'react-native'

import { useDishTypes } from '@/services/api/use-dish-types'
import { useRecentSearches } from '@/services/api/use-recent-searches'

import type { SearchHomeProps } from '@/components/search/search-home'

type SearchHomeOptions = {
  onFilterByDishType: (code: string) => void;
  onQueryChange: (query: string) => void;
}

/**
 * The home of Search: a recent search fills the search bar and goes first again, its « × » removes it, and a dish
 * type tile filters by that type. `addRecentSearch` records a text searched.
 */
export const useSearchHome = ({ onFilterByDishType, onQueryChange }: SearchHomeOptions) => {
  const recent = useRecentSearches()
  const dishTypes = useDishTypes()
  const home: SearchHomeProps = {
    categories: dishTypes.data?.map(({ code, imageUrl, label }) => {
      return { id: code, imageUrl: imageUrl ?? undefined, label }
    }),
    onRecentSearchRemove: recent.remove,
    recentSearches: recent.queries,
    onCategoryPress: (code) => {
      Keyboard.dismiss()
      onFilterByDishType(code)
    },
    onRecentSearchPress: (query) => {
      Keyboard.dismiss()
      onQueryChange(query)
      recent.add(query)
    },
  }

  return { addRecentSearch: recent.add, home }
}
