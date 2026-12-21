/**
 * ImageTile component types
 */

import type { ImageSourcePropType } from 'react-native'

export type ImageTileProps = {

  /** Shown on the photo and read by screen readers. */
  label: string;
  source: ImageSourcePropType;
  onPress?: () => void;
  testID?: string;
}
