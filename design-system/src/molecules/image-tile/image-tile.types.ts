/**
 * ImageTile component types
 */

import type { ImageSourcePropType } from 'react-native'

export type ImageTileProps = {

  /** Shown on the photo and read by screen readers. */
  label: string;

  onPress?: () => void;

  /** Without it, the tile shows the imageOff glyph, as a recipe without photo. */
  source?: ImageSourcePropType;
  testID?: string;
}
