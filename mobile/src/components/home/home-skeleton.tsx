import { LoadingSkeleton, spacing } from '@food/design-system'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import { TILE_WIDTH } from './home-sections'

/** The shape of the home sections while they load. */
export const HomeSkeleton = () => {
  return (
    <>
      <View style={styles.skeleton}>
        <LoadingSkeleton height={SKELETON_TITLE_HEIGHT} type="text" width={SKELETON_TITLE_WIDTH} />
        <LoadingSkeleton height={SKELETON_SLOT_HEIGHT} />
        <LoadingSkeleton height={SKELETON_SLOT_HEIGHT} />
      </View>
      <View style={styles.skeleton}>
        <LoadingSkeleton height={SKELETON_TITLE_HEIGHT} type="text" width={SKELETON_TITLE_WIDTH} />
        <LoadingSkeleton height={SKELETON_ROW_HEIGHT} />
        <LoadingSkeleton height={SKELETON_ROW_HEIGHT} />
      </View>
      <View style={styles.skeleton}>
        <LoadingSkeleton height={SKELETON_TITLE_HEIGHT} type="text" width={SKELETON_TITLE_WIDTH} />
        <View style={styles.skeletonTiles}>
          <LoadingSkeleton height={TILE_WIDTH} width={TILE_WIDTH} />
          <LoadingSkeleton height={TILE_WIDTH} width={TILE_WIDTH} />
          <LoadingSkeleton height={TILE_WIDTH} width={TILE_WIDTH} />
        </View>
      </View>
    </>
  )
}

const SKELETON_TITLE_WIDTH = 140
const SKELETON_TITLE_HEIGHT = 20
const SKELETON_SLOT_HEIGHT = 64
const SKELETON_ROW_HEIGHT = 44

const styles = StyleSheet.create({
  skeleton: {
    gap: spacing['3'],
  },
  skeletonTiles: {
    flexDirection: 'row',
    gap: spacing['3'],
    overflow: 'hidden',
  },
})
