/**
 * Avatar component types
 */

import type { ImageSourcePropType } from 'react-native'

type AvatarProps = {

  /** Omit when the avatar sits next to the person's name (decorative). */
  accessibilityLabel?: string;

  /** 1 or 2 letters. */
  initials?: string;
  size?: AvatarSize;

  /** Photo; initials, then the user glyph, are shown without it or when it fails. */
  source?: ImageSourcePropType;
  testID?: string;
}

type AvatarSize = 'large' | 'medium' | 'small'

export type { AvatarProps, AvatarSize }
