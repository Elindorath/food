/**
 * Image component types
 */

import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native'

type ImageProps = {
  accessibilityLabel: string;
  source: ImageSourcePropType;

  /** Called once the picture shows. */
  onLoad?: () => void;
  ratio?: ImageRatio;

  /** Corners of `radius.md`; false for edge-to-edge pictures. */
  rounded?: boolean;

  /** Sizing of the frame, e.g. a fixed height instead of the ratio. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** `fill` takes the size of the parent, which sets the height. */
type ImageRatio = '1:1' | '4:3' | '16:9' | 'fill'

export type { ImageProps, ImageRatio }
