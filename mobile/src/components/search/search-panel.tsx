import { EmptyState, SearchBar, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { LoadError } from '@/components/load-error'
import { RecipeRow } from '@/components/recipe/recipe-row'
import { RecipeRowListSkeleton } from '@/components/recipe/recipe-row-list'

import { formatResultCount, SEARCH_MAX_LENGTH, searchEmptyStateOf, SearchFilterRow } from './search-filter-row'
import { SearchHome } from './search-home'
import { SearchSuggestions } from './search-suggestions'

import type { Except } from 'type-fest'

import type { SearchScreenProps } from '@/screens/search-screen/search-screen'

export type SearchPanelProps = Except<SearchScreenProps, 'autoFocus' | 'onBack' | 'testID'>

/** The search of SearchScreen inside a sheet, which scrolls it: the results are not a list of their own. */
export const SearchPanel = ({
  filters,
  hasPreferences,
  isError = false,
  isLoading = false,
  onQueryChange,
  onRecipePress,
  onRetry,
  onSearch,
  query,
  resultCount,
  results,
  suggestions,
  ...home
}: SearchPanelProps) => {
  const { i18n, t } = useLingui()

  const renderBody = () => {
    if (isLoading) {
      return <RecipeRowListSkeleton />
    }

    if (isError) {
      return (
        <LoadError
          message={t`La recherche demande une connexion. Vérifiez votre réseau, puis réessayez.`}
          onRetry={onRetry}
          title={t`Recherche indisponible`}
        />
      )
    }

    if (results === undefined) {
      return <SearchHome {...home} />
    }

    if (results.length === 0) {
      return <EmptyState {...searchEmptyStateOf(i18n, filters)} />
    }

    return (
      <View>
        <View style={styles.count}>
          <Text textColor="secondary" variant="caption">
            {formatResultCount(i18n, resultCount ?? results.length, hasPreferences)}
          </Text>
        </View>
        {
          results.map(({ id, ...recipe }) => {
            return (
              <RecipeRow
                key={id}
                {...recipe}
                onPress={
                  onRecipePress === undefined
                    ? undefined
                    : () => {
                        onRecipePress(id)
                      }
                }
              />
            )
          })
        }
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.search}>
        <SearchBar
          maxLength={SEARCH_MAX_LENGTH}
          onChangeText={onQueryChange}
          onSearch={onSearch}
          placeholder={t`Recette, ingrédient, catégorie`}
          returnKeyType="search"
          value={query}
        />
        {
          filters !== undefined && !isError && suggestions === undefined && (
            <ScrollView contentContainerStyle={styles.filters} showsHorizontalScrollIndicator={false} horizontal>
              <SearchFilterRow {...filters} />
            </ScrollView>
          )
        }
      </View>
      {suggestions === undefined ? renderBody() : <SearchSuggestions {...suggestions} onRecipePress={onRecipePress} query={query ?? ''} />}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    gap: spacing['6'],
  },
  count: {
    paddingBottom: spacing['4'],
  },
  filters: {
    gap: spacing['2'],
  },
  search: {
    gap: spacing['2'],
  },
})
