import { spacing } from '@food/design-system'
import { LegendList } from '@legendapp/list/react-native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { columnGapPadding, twoColumnCell } from '../two-columns'

import { RecipeTile } from './recipe-tile'
import { RecipeTileSkeleton } from './recipe-tile-skeleton'

import type { RecipeSummary } from './recipe'

const COLUMN_GAP = spacing['3']
const ROW_GAP = spacing['6']
const SKELETON_COUNT = 4

// A square photo on half the width, then the title and details: tiles render from it before the list is measured.
const TILE_HEIGHT = 250

type RecipeTileGridProps = {
  readonly recipes: RecipeSummary[];
  readonly onRecipePress?: (id: string) => void;
}

const RecipeTileGrid = ({ onRecipePress, recipes }: RecipeTileGridProps) => {
  return (
    <LegendList
      columnWrapperStyle={{ rowGap: ROW_GAP }}
      data={recipes}
      estimatedItemSize={TILE_HEIGHT}
      keyExtractor={
        (recipe) => {
          return recipe.id
        }
      }
      numColumns={2}
      // `Image` keeps its load state, which a recycled tile would carry over to another recipe.
      recycleItems={false}
      renderItem={
        ({ index, item: { id, ...recipe } }) => {
          // The list sizes the columns; its own column gap overflows the list on both sides.
          return (
            <View style={styles.columnGap(index)}>
              <RecipeTile
                {...recipe}
                onPress={
                  onRecipePress === undefined
                    ? undefined
                    : () => {
                        onRecipePress(id)
                      }
                }
              />
            </View>
          )
        }
      }
      showsVerticalScrollIndicator={false}
      showImmediately
    />
  )
}

/** Loading placeholder of RecipeTileGrid. */
const RecipeTileGridSkeleton = () => {
  return (
    <View style={styles.skeleton}>
      {
        Array.from({ length: SKELETON_COUNT }, (_, index) => {
          return (
            <View key={index} style={styles.cell(index)}>
              <RecipeTileSkeleton />
            </View>
          )
        })
      }
    </View>
  )
}

const styles = StyleSheet.create({
  skeleton: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: ROW_GAP,
  },
  cell: (index: number) => {
    return twoColumnCell(index, COLUMN_GAP)
  },
  columnGap: (index: number) => {
    return columnGapPadding(index, COLUMN_GAP)
  },
})

export { RecipeTileGrid, RecipeTileGridSkeleton }
export type { RecipeTileGridProps }
