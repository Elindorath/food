import { ContentSection, ImageTile, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { ScrollView, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { CookWithStock } from '../stock/cook-with-stock'
import { twoColumnCell } from '../two-columns'

import { SuggestionRow } from './suggestion-row'

type SearchCategory = {
  id: string;
  label: string;
  imageUrl?: string;
}

type SearchHomeProps = {
  readonly categories?: SearchCategory[];
  readonly onCategoryPress?: (id: string) => void;

  /** Shows « Cuisiner avec ce que j'ai » under the recent searches. */
  readonly onCookWithStock?: () => void;
  readonly onRecentSearchPress?: (query: string) => void;
  readonly onRecentSearchRemove?: (query: string) => void;
  readonly recentSearches?: string[];
}

/** Search before any query: recent searches, « Cuisiner avec ce que j'ai » and categories, each hidden when empty. */
const SearchHome = ({
  categories = [],
  onCategoryPress,
  onCookWithStock,
  onRecentSearchPress,
  onRecentSearchRemove,
  recentSearches = [],
}: SearchHomeProps) => {
  const { t } = useLingui()

  return (
    <ScrollView contentContainerStyle={styles.sections} showsVerticalScrollIndicator={false}>
      {
        recentSearches.length > 0 && (
          <ContentSection title={t`Recherches récentes`}>
            <View>
              {
                recentSearches.map((query) => {
                  return (
                    <SuggestionRow
                      key={query}
                      label={query}
                      onPress={
                        onRecentSearchPress === undefined
                          ? undefined
                          : () => {
                              onRecentSearchPress(query)
                            }
                      }
                      onRemove={
                        onRecentSearchRemove === undefined
                          ? undefined
                          : () => {
                              onRecentSearchRemove(query)
                            }
                      }
                    />
                  )
                })
              }
            </View>
          </ContentSection>
        )
      }
      {onCookWithStock !== undefined && <CookWithStock onPress={onCookWithStock} />}
      {
        categories.length > 0 && (
          <ContentSection title={t`Parcourir par catégorie`}>
            <View style={styles.categories}>
              {
                categories.map(({ id, imageUrl, label }, index) => {
                  return (
                    <View key={id} style={styles.cell(index)}>
                      <ImageTile
                        label={label}
                        onPress={
                          onCategoryPress === undefined
                            ? undefined
                            : () => {
                                onCategoryPress(id)
                              }
                        }
                        source={imageUrl === undefined ? undefined : { uri: imageUrl }}
                      />
                    </View>
                  )
                })
              }
            </View>
          </ContentSection>
        )
      }
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing['3'],
  },
  sections: {
    gap: spacing['6'],
  },
  cell: (index: number) => {
    return twoColumnCell(index, spacing['3'])
  },
})

export { SearchHome }
export type { SearchCategory, SearchHomeProps }
