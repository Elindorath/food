import { spacing } from '@food/design-system'
import { FlatList, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { RecipeRow } from './recipe-row'
import { RecipeRowSkeleton } from './recipe-row-skeleton'

import type { ReactElement } from 'react'

import type { RecipeSummary } from './recipe'

const SKELETON_COUNT = 6

type RecipeRowListProps = {
  readonly recipes: RecipeSummary[];

  /** Above the rows, scrolling with them. */
  readonly header?: ReactElement;
  readonly onRecipePress?: (id: string) => void;
}

const RecipeRowList = ({ header, onRecipePress, recipes }: RecipeRowListProps) => {
  return (
    <FlatList
      data={recipes}
      keyExtractor={
        (recipe) => {
          return recipe.id
        }
      }
      ListHeaderComponent={header}
      ListHeaderComponentStyle={styles.header}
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
