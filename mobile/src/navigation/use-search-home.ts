import { useState } from 'react'
import { Keyboard } from 'react-native'

import { wordStartRange } from '@/components/search/word-start-range'
import { toImageUrl } from '@/services/api/to-image-url'
import { useDishTypes } from '@/services/api/use-dish-types'
import { useRecentSearches } from '@/services/api/use-recent-searches'
import { useSearchSuggestions } from '@/services/api/use-search-suggestions'

import type { FilterIngredient } from '@/components/search/recipe-filters'
import type { SearchHomeProps } from '@/components/search/search-home'
import type { SearchSuggestionsProps } from '@/components/search/search-suggestions'
import type { DishType } from '@/services/api/gen/types/DishType'

// As many as the API suggests recipes and ingredients.
const CATEGORY_LIMIT = 3

type SearchHomeOptions = {
  onFilterByDishType: (code: string) => void;
  onFilterByIngredient: (ingredient: FilterIngredient) => void;
  text: SearchText;
}

type SearchText = ReturnType<typeof useSearchText>

type TypedSuggestionsOptions = SearchHomeOptions & {
  dishTypes: DishType[] | undefined;
}

/**
 * The home of Search and its suggestions while typing. A recent search is searched again and goes first; its « × »
 * removes it. A dish type, from a tile or a suggestion, filters by that type; a suggested ingredient becomes a filter.
 * The search key searches the text and records it; `recordSearch` records the text searched, as one of its recipes is
 * opened.
 */
const useSearchHome = ({ onFilterByDishType, onFilterByIngredient, text }: SearchHomeOptions) => {
  const recent = useRecentSearches()
  const dishTypes = useDishTypes()
  const suggestions = useTypedSuggestions({ dishTypes: dishTypes.data, onFilterByDishType, onFilterByIngredient, text })
  const home: SearchHomeProps = {
    categories: dishTypes.data?.map(({ code, imageUrl, label }) => {
      return { id: code, imageUrl: toImageUrl(imageUrl), label }
    }),
    onRecentSearchRemove: recent.remove,
    recentSearches: recent.queries,
    onCategoryPress: (code) => {
      Keyboard.dismiss()
      onFilterByDishType(code)
    },
    onRecentSearchPress: (query) => {
      Keyboard.dismiss()
      text.submit(query)
      recent.add(query)
    },
  }

  return {
    home,
    suggestions,
    onSearch: (query: string) => {
      Keyboard.dismiss()
      text.submit(query)
      recent.add(query)
    },
    recordSearch: () => {
      if (!text.isSuggesting) {
        recent.add(text.searched)
      }
    },
  }
}

/**
 * The text of the search bar and the text searched, which only the search key, a recent search or a suggestion set:
 * while they differ, the bar shows suggestions. Emptying the bar empties the search.
 */
const useSearchText = () => {
  const [query, setQuery] = useState('')
  const [searched, setSearched] = useState('')

  return {
    isSuggesting: query.trim() !== '' && query !== searched,
    query,
    searched,
    change: (text: string) => {
      setQuery(text)

      if (text.trim() === '') {
        setSearched('')
      }
    },
    submit: (text: string) => {
      setQuery(text)
      setSearched(text)
    },
  }
}

// The suggestions for the text typed, while it is not searched; choosing a category or an ingredient empties the bar.
const useTypedSuggestions = ({ dishTypes = [], onFilterByDishType, onFilterByIngredient, text }: TypedSuggestionsOptions) => {
  const typed = text.isSuggesting ? text.query : ''
  const suggested = useSearchSuggestions(typed)

  const filterBy = (filter: () => void) => {
    Keyboard.dismiss()
    text.submit('')
    filter()
  }

  const suggestions: Omit<SearchSuggestionsProps, 'onRecipePress' | 'query'> = {
    categories: dishTypes.filter(({ label }) => {
      return wordStartRange(label, typed) !== undefined
    }).slice(0, CATEGORY_LIMIT).map(({ code, label }) => {
      return { id: code, label }
    }),
    ingredients: suggested?.ingredients ?? [],
    recipes: suggested?.recipes ?? [],
    onCategoryPress: (code) => {
      filterBy(() => {
        onFilterByDishType(code)
      })
    },
    onIngredientPress: (ingredient) => {
      filterBy(() => {
        onFilterByIngredient(ingredient)
      })
    },
  }


  return text.isSuggesting ? suggestions : undefined
}

export { useSearchHome, useSearchText }
