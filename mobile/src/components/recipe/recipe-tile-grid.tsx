import { spacing } from '@food/design-system'
import { FlatList, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { twoColumnCell } from '../two-columns'

import { RecipeTile } from './recipe-tile'
import { RecipeTileSkeleton } from './recipe-tile-skeleton'

import type { RecipeSummary } from './recipe'

const SKELETON_COUNT = 4

type RecipeTileGridProps = {
  readonly recipes: RecipeSummary[];
  readonly onRecipePress?: (id: string) => void;
}

const RecipeTileGrid = ({ onRecipePress, recipes }: RecipeTileGridProps) => {
  return (
    <FlatList
      contentContainerStyle={styles.rows}
      data={recipes}
      keyExtractor={
        (recipe) => {
          return recipe.id
        }
      }
      numColumns={2}
      renderItem={
        ({ index, item: { id, ...recipe } }) => {
          return (
            <View style={styles.cell(index)}>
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
  rows: {
    gap: spacing['6'],
  },
  skeleton: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing['6'],
  },
  cell: (index: number) => {
    return twoColumnCell(index, spacing['3'])
  },
})

export { RecipeTileGrid, RecipeTileGridSkeleton }
export type { RecipeTileGridProps }
