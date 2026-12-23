import { EmptyState, ErrorState, SearchBar, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { RecipeRow } from '@/components/recipe/recipe-row'
import { RecipeRowListSkeleton } from '@/components/recipe/recipe-row-list'

import { formatResultCount, SEARCH_MAX_LENGTH, SearchFilterRow } from './search-filter-row'
import { SearchHome } from './search-home'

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
  resultCount,
  results,
  ...home
}: SearchPanelProps) => {
  const { i18n, t } = useLingui()
  const isSearching = results !== undefined || isLoading

  const renderBody = () => {
    if (isLoading) {
      return <RecipeRowListSkeleton />
    }

    if (isError) {
      return (
        <ErrorState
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
      return <EmptyState message={t`Essayez de modifier vos critères de recherche`} title={t`Aucun résultat`} />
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
        />
        {
          filters !== undefined && !isError && isSearching && (
            <ScrollView contentContainerStyle={styles.filters} showsHorizontalScrollIndicator={false} horizontal>
              <SearchFilterRow {...filters} />
            </ScrollView>
          )
        }
      </View>
      {renderBody()}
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
