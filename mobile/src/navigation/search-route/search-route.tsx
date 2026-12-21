import { useState } from 'react'
import { Keyboard } from 'react-native'

import { SearchScreen } from '@/screens/search-screen/search-screen'
import { useRecipeSearch } from '@/services/api/use-recipe-search'

import type { RecipesStackParameterList, RootStackParameterList } from '../types'

import type { CompositeScreenProps } from '@react-navigation/native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import type { SearchSort } from '@/components/search/search-results'

type SearchRouteProps = CompositeScreenProps<
  NativeStackScreenProps<RecipesStackParameterList, 'search'>,
  NativeStackScreenProps<RootStackParameterList>
>

/** Searches as the text is typed; an empty text shows the home of Search. */
export const SearchRoute = ({ navigation }: SearchRouteProps) => {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SearchSort>('RELEVANCE')
  const { isError, isLoading, isLoadingMore, loadMore, results, retry, total } = useRecipeSearch(query, sort)

  return (
    <SearchScreen
      isError={isError}
      isLoading={isLoading}
      isLoadingMore={isLoadingMore}
      onBack={
        () => {
          navigation.goBack()
        }
      }
      onEndReached={loadMore}
      onQueryChange={setQuery}
      onRecipePress={
        (id) => {
          navigation.navigate('recipeDetail', { recipeId: id })
        }
      }
      onRetry={retry}
      // The search runs as the text is typed: the search button only closes the keyboard.
      onSearch={
        () => {
          Keyboard.dismiss()
        }
      }
      onSortChange={setSort}
      resultCount={total}
      results={results}
      sort={sort}
      autoFocus
    />
  )
}
