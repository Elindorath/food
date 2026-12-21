import { spacing } from '@food/design-system'
import { LegendList } from '@legendapp/list/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { RecipeRow } from './recipe-row'
import { RecipeRowSkeleton } from './recipe-row-skeleton'

import type { ReactElement } from 'react'

import type { RecipeSummary } from './recipe'

const SKELETON_COUNT = 6

// A 72 thumbnail, 8 above and below it, and the bottom border: rows render from it before the list is measured.
const ROW_HEIGHT = 89

type RecipeRowListProps = {
  readonly recipes: RecipeSummary[];

  /** Above the rows, scrolling with them. */
  readonly header?: ReactElement;

  /** Shows a placeholder row under the last one. */
  readonly isLoadingMore?: boolean;
  readonly onEndReached?: () => void;
  readonly onRecipePress?: (id: string) => void;
}

const RecipeRowList = ({ header, isLoadingMore = false, onEndReached, onRecipePress, recipes }: RecipeRowListProps) => {
  return (
    <LegendList
      data={recipes}
      estimatedItemSize={ROW_HEIGHT}
      keyExtractor={
        (recipe) => {
          return recipe.id
        }
      }
      ListFooterComponent={isLoadingMore ? <RecipeRowSkeleton /> : undefined}
      ListHeaderComponent={header}
      ListHeaderComponentStyle={styles.header}
      onEndReached={
        onEndReached === undefined
          ? undefined
          : () => {
              onEndReached()
            }
      }
      // `Image` keeps its load state, which a recycled row would carry over to another recipe.
      recycleItems={false}
      renderItem={
        ({ item: { id, ...recipe } }) => {
          return (
            <RecipeRow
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
        }
      }
      showsVerticalScrollIndicator={false}
      showImmediately
    />
  )
}

/** Loading placeholder of RecipeRowList. */
const RecipeRowListSkeleton = () => {
  return (
    <View>
      {
        Array.from({ length: SKELETON_COUNT }, (_, index) => {
          return <RecipeRowSkeleton key={index} />
        })
      }
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing['4'],
  },
})

export { RecipeRowList, RecipeRowListSkeleton }
export type { RecipeRowListProps }
