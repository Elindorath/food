import { LoadingSkeleton, radius, spacing } from '@food/design-system'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

const THUMBNAIL_SIZE = 72

/** Loading placeholder with the footprint of a RecipeRow. */
export const RecipeRowSkeleton = ({ testID }: { readonly testID?: string; }) => {
  return (
    <View style={styles.row} testID={testID}>
      {/* Clips the skeleton to the thumbnail corners, which LoadingSkeleton has no radius for. */}
      <View style={styles.thumbnail}>
        <LoadingSkeleton height={THUMBNAIL_SIZE} width={THUMBNAIL_SIZE} />
      </View>
      <View style={styles.texts}>
        <LoadingSkeleton type="text" width={180} />
        <LoadingSkeleton height={12} type="text" width={120} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    row: {
      alignItems: 'center',
      borderBottomColor: theme.colors.border.subtle,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: spacing['3'],
      paddingVertical: spacing['2'],
    },
    texts: {
      flex: 1,
      gap: spacing['2'],
    },
    thumbnail: {
      borderRadius: radius.md,
      overflow: 'hidden',
    },
  }
})
