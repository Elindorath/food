import { LoadingSkeleton, spacing } from '@food/design-system'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

/** Loading placeholder with the footprint of a RecipeTile. */
export const RecipeTileSkeleton = ({ testID }: { readonly testID?: string; }) => {
  // LoadingSkeleton takes a height in points: the square follows the measured width.
  const [mediaSize, setMediaSize] = useState(0)

  return (
    <View style={styles.tile} testID={testID}>
      <View
        onLayout={
          (event) => {
            setMediaSize(event.nativeEvent.layout.width)
          }
        }
        style={styles.media}
      >
        {mediaSize > 0 && <LoadingSkeleton height={mediaSize} type="card" />}
      </View>
      <LoadingSkeleton type="text" width={150} />
      <LoadingSkeleton type="text" width={100} />
      <LoadingSkeleton height={12} type="text" width={110} />
    </View>
  )
}

const styles = StyleSheet.create({
  media: {
    aspectRatio: 1,
  },
  tile: {
    gap: spacing['2'],
  },
})
