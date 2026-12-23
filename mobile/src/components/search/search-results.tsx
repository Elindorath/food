import { SortButton, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { OptionSheet } from '../option-sheet'
import type { RecipeSummary } from '../recipe/recipe'
import { RecipeRowList } from '../recipe/recipe-row-list'

import { formatResultCount } from './search-filter-row'

type SearchResultsProps = {
  readonly results: RecipeSummary[];
  readonly sort: SearchSort;

  /** Number of matches, results not loaded yet included. */
  readonly total: number;

  /** The search applies the food preferences: the count says so. */
  readonly hasPreferences?: boolean;
  readonly isLoadingMore?: boolean;
  readonly onEndReached?: () => void;
  readonly onRecipePress?: (id: string) => void;
  readonly onSortChange?: (sort: SearchSort) => void;
}

type SearchSort = 'DURATION' | 'RATING' | 'RELEVANCE'

const SORTS = ['RELEVANCE', 'DURATION', 'RATING'] as const

/** The number of matches and the sort order above the rows; the sort options open in a sheet. */
const SearchResults = ({ hasPreferences, isLoadingMore, onEndReached, onRecipePress, onSortChange, results, sort, total }: SearchResultsProps) => {
  const insets = useSafeAreaInsets()
  const { i18n, t } = useLingui()
  const [isSortOpen, setIsSortOpen] = useState(false)

  const sortLabels = { DURATION: t`Plus rapides`, RATING: t`Mieux notées`, RELEVANCE: t`Pertinence` }

  return (
    <>
      <RecipeRowList
        header={
          <View style={styles.header}>
            <Text textColor="secondary" variant="caption">
              {formatResultCount(i18n, total, hasPreferences)}
            </Text>
            <SortButton
              onPress={
                () => {
                  setIsSortOpen(true)
                }
              }
              value={sortLabels[sort]}
            />
          </View>
        }
        isLoadingMore={isLoadingMore}
        onEndReached={onEndReached}
        onRecipePress={onRecipePress}
        recipes={results}
      />
      <OptionSheet
        bottomInset={insets.bottom}
        onDismiss={
          () => {
            setIsSortOpen(false)
          }
        }
        onSelect={
          (selected) => {
            setIsSortOpen(false)
            onSortChange?.(selected)
          }
        }
        options={
          SORTS.map((value) => {
            return { label: sortLabels[value], value }
          })
        }
        selected={sort}
        title={t`Trier par`}
        topInset={insets.top}
        visible={isSortOpen}
      />
    </>
  )
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
})

export { SearchResults }
export type { SearchResultsProps, SearchSort }
