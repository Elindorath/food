/**
 * FrostBackground - Blurred, translucent backdrop of the frost variants (IconButton, OverlayBadge)
 *
 * Fills its parent, which must clip it (`overflow: 'hidden'` and the parent's radius).
 */

import { BlurView } from 'expo-blur'
import { View } from 'react-native'

import { styles } from './frost-background.styles'

// Approximates the 16 px background blur of overlay/frost in Figma.
const BLUR_INTENSITY = 80

export type FrostBackgroundProps = {

  /** Fill over the blur; overlay.frost by default. */
  readonly color?: string;
}

export const FrostBackground = ({ color }: FrostBackgroundProps) => {
  return (
    <View pointerEvents="none" style={styles.container}>
      <BlurView intensity={BLUR_INTENSITY} style={styles.layer} />
      <View style={styles.tint(color)} />
    </View>
  )
}
